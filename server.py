from __future__ import annotations

import csv
import difflib
import io
import json
import shutil
import subprocess
import secrets
import string
import sys
import tempfile
import zipfile
from html.parser import HTMLParser
from pathlib import Path

from flask import Flask, abort, jsonify, request, send_file, send_from_directory

ROOT = Path(__file__).resolve().parent
MAX_FILE_BYTES = 50 * 1024 * 1024
app = Flask(__name__, static_folder=None)
app.config["MAX_CONTENT_LENGTH"] = MAX_FILE_BYTES * 4


def require_pdf(data: bytes, password: str = ""):
    import fitz

    doc = fitz.open(stream=data, filetype="pdf")
    if doc.needs_pass and not doc.authenticate(password):
        doc.close()
        raise ValueError("A senha não está correta.")
    return doc


def pdf_bytes(doc, linear: bool = False) -> bytes:
    import fitz

    return doc.tobytes(garbage=4, deflate=True, linear=linear, encryption=fitz.PDF_ENCRYPT_NONE)


def response(data: bytes, filename: str, mime: str = "application/pdf"):
    return send_file(io.BytesIO(data), mimetype=mime, as_attachment=True, download_name=filename)


def text_pdf(text: str, title: str = "PDF Toolbox"):
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfbase.pdfmetrics import stringWidth
    from reportlab.pdfgen import canvas

    output = io.BytesIO()
    page_width, page_height = A4
    pdf = canvas.Canvas(output, pagesize=A4, pageCompression=1)
    pdf.setTitle(title)
    left, top, bottom = 48, page_height - 54, 48
    y = top
    for paragraph in text.splitlines() or [""]:
        words = paragraph.split()
        line = ""
        for word in words:
            candidate = (line + " " + word).strip()
            if stringWidth(candidate, "Helvetica", 10) > page_width - 2 * left:
                pdf.drawString(left, y, line)
                y -= 15
                line = word
            else:
                line = candidate
        pdf.drawString(left, y, line)
        y -= 15
        if y < bottom:
            pdf.showPage()
            y = top
    pdf.save()
    return output.getvalue()


def get_text(data: bytes, password: str = ""):
    doc = require_pdf(data, password)
    try:
        return [page.get_text("text") for page in doc]
    finally:
        doc.close()


def open_pypdf_reader(data: bytes, password: str = ""):
    from pypdf import PdfReader

    reader = PdfReader(io.BytesIO(data))
    if reader.is_encrypted and not reader.decrypt(password):
        raise ValueError("A senha não está correta ou é necessária para abrir este PDF.")
    return reader


def selected_pages(value: str, count: int):
    if not value or value.strip().lower() == "todas":
        return list(range(count))
    pages = set()
    for part in value.split(","):
        part = part.strip()
        if "-" in part:
            start, end = part.split("-", 1)
            a, b = int(start), int(end)
            if a > b:
                a, b = b, a
            pages.update(range(max(1, a), min(count, b) + 1))
        elif part:
            pages.add(int(part))
    result = [n - 1 for n in sorted(pages) if 1 <= n <= count]
    if not result:
        raise ValueError("Informe páginas válidas, como 1-3,5.")
    return result


def render_image_pdf(doc, mode: str = "color", scale: float = 1.5):
    import fitz
    from PIL import Image, ImageOps

    output = fitz.open()
    for page in doc:
        pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
        image = Image.open(io.BytesIO(pix.tobytes("png")))
        if mode == "gray":
            image = ImageOps.grayscale(image).convert("RGB")
        elif mode == "bw":
            image = ImageOps.grayscale(image).point(lambda value: 255 if value > 180 else 0).convert("RGB")
        elif mode == "invert":
            image = ImageOps.invert(image.convert("RGB"))
        elif mode == "downsample":
            image.thumbnail((1200, 1600))
        image_bytes = io.BytesIO()
        image.save(image_bytes, format="JPEG", quality=84, optimize=True)
        page_out = output.new_page(width=page.rect.width, height=page.rect.height)
        page_out.insert_image(page_out.rect, stream=image_bytes.getvalue())
    return output


def image_to_pdf(images: list[bytes]):
    import fitz
    from PIL import Image

    output = fitz.open()
    for data in images:
        image = Image.open(io.BytesIO(data))
        width, height = image.size
        page = output.new_page(width=width, height=height)
        page.insert_image(page.rect, stream=data)
    return output


def make_docx(text: str):
    from docx import Document

    doc = Document()
    for line in text.splitlines():
        doc.add_paragraph(line)
    output = io.BytesIO()
    doc.save(output)
    return output.getvalue()


def office_text_pdf(lines: list[str], title: str):
    return text_pdf(title + "\n\n" + "\n".join(lines), title)


def uploaded_files():
    files = request.files.getlist("files")
    if any(file.content_length and file.content_length > MAX_FILE_BYTES for file in files):
        raise ValueError("Cada arquivo deve ter no máximo 50 MB.")
    result = [(file.filename or "arquivo", file.read()) for file in files if file.filename]
    if not result and request.files.get("file"):
        file = request.files["file"]
        result = [(file.filename or "arquivo", file.read())]
    if any(len(data) > MAX_FILE_BYTES for _, data in result):
        raise ValueError("Cada arquivo deve ter no máximo 50 MB.")
    return result


def simple_report(title: str, body: str, filename: str = "relatorio.txt"):
    return response(body.encode("utf-8"), filename, "text/plain; charset=utf-8")


class TextOnlyHTML(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_data(self, data):
        value = data.strip()
        if value:
            self.parts.append(value)


def handle(number: int, files: list[tuple[str, bytes]], form):
    import fitz

    text = form.get("text", "").strip()
    password = form.get("password", "")
    pages_spec = form.get("pages", "todas")
    first_name, first = files[0] if files else ("", b"")

    if number == 71:
        length = max(12, min(64, int(form.get("length", "20"))))
        alphabet = string.ascii_letters + string.digits + "!@#$%&*+-_"
        value = "".join(secrets.choice(alphabet) for _ in range(length))
        return simple_report("Senha gerada", value, "senha.txt")
    if number == 96 or number == 97:
        import qrcode

        if not text:
            raise ValueError("Informe o texto ou link para gerar o QR Code.")
        qr = qrcode.make(text)
        output = io.BytesIO()
        qr.save(output, format="PNG")
        return response(output.getvalue(), "pdf-toolbox-qr.png", "image/png")
    if number in (76, 77, 80, 81, 82, 83):
        from reportlab.lib.pagesizes import A4
        from reportlab.pdfgen import canvas

        output = io.BytesIO()
        size = (252, 144) if number == 80 else A4
        pdf = canvas.Canvas(output, pagesize=size, pageCompression=1)
        width, height = size
        if number == 76:
            pdf.setTitle("PDF em branco")
            pdf.showPage()
        else:
            title = {
                77: form.get("title", "Documento"),
                80: form.get("title", "Cartão"),
                81: form.get("title", "Currículo"),
                82: form.get("title", "Carta de apresentação"),
                83: form.get("title", "Fatura")
            }[number]
            pdf.setTitle(title)
            pdf.setFont("Helvetica-Bold", 20 if number != 80 else 14)
            pdf.drawString(48, height - 60, title[:70])
            pdf.setFont("Helvetica", 11)
            y = height - 92
            for line in text.splitlines():
                if y < 48:
                    pdf.showPage()
                    pdf.setFont("Helvetica", 11)
                    y = height - 48
                pdf.drawString(48, y, line[:110])
                y -= 18
            pdf.showPage()
        pdf.save()
        return response(output.getvalue(), "pdf-toolbox-criado.pdf")
    if number == 79:
        if not files:
            raise ValueError("Selecione imagens para montar a colagem.")
        if len(files) > 4:
            raise ValueError("A colagem aceita até quatro imagens.")
        from PIL import Image, ImageOps, ImageDraw

        tile = 600
        sheet = Image.new("RGB", (tile * 2, tile * 2), "white")
        for index, (_, data) in enumerate(files[:4]):
            image = Image.open(io.BytesIO(data)).convert("RGB")
            image = ImageOps.fit(image, (tile, tile))
            sheet.paste(image, ((index % 2) * tile, (index // 2) * tile))
        output = io.BytesIO()
        sheet.save(output, format="PNG")
        return response(image_to_pdf([output.getvalue()]).tobytes(), "pdf-toolbox-colagem.pdf")
    if number in (41, 78):
        if not files:
            raise ValueError("Selecione imagens para criar o PDF.")
        doc = image_to_pdf([data for _, data in files])
        return response(pdf_bytes(doc), "pdf-toolbox-imagens.pdf")
    if number == 9:
        if len(files) < 2:
            raise ValueError("Selecione dois PDFs para comparar.")
        left = get_text(files[0][1], password)
        right = get_text(files[1][1], password)
        rows = []
        count = max(len(left), len(right))
        for index in range(count):
            a = left[index] if index < len(left) else "(sem página)"
            b = right[index] if index < len(right) else "(sem página)"
            rows.extend(difflib.unified_diff(a.splitlines(), b.splitlines(), fromfile="PDF A - página " + str(index + 1), tofile="PDF B - página " + str(index + 1), lineterm=""))
        return simple_report("Comparação de PDFs", "\n".join(rows) or "Nenhuma diferença de texto encontrada.", "comparacao-pdfs.txt")
    if number in (10, 46, 47, 48, 55):
        if not files:
            raise ValueError("Selecione um arquivo para converter.")
        suffix = Path(first_name).suffix.lower()
        lines = []
        if suffix == ".docx":
            from docx import Document

            source = Document(io.BytesIO(first))
            lines = [paragraph.text for paragraph in source.paragraphs]
        elif suffix in (".xlsx", ".xlsm"):
            from openpyxl import load_workbook

            book = load_workbook(io.BytesIO(first), read_only=True, data_only=True)
            for sheet in book.worksheets:
                lines.append("Planilha: " + sheet.title)
                lines.extend(" | ".join("" if cell is None else str(cell) for cell in row) for row in sheet.iter_rows(values_only=True))
        elif suffix == ".pptx":
            from pptx import Presentation

            deck = Presentation(io.BytesIO(first))
            for slide_index, slide in enumerate(deck.slides, 1):
                lines.append("Slide " + str(slide_index))
                lines.extend(shape.text for shape in slide.shapes if getattr(shape, "has_text_frame", False) and shape.text)
        elif suffix in (".html", ".htm", ".txt"):
            parser = TextOnlyHTML()
            parser.feed(first.decode("utf-8", errors="replace"))
            lines = parser.parts or [first.decode("utf-8", errors="replace")]
        elif suffix in (".png", ".jpg", ".jpeg", ".webp"):
            doc = image_to_pdf([first])
            return response(pdf_bytes(doc), "pdf-toolbox-convertido.pdf")
        else:
            raise ValueError("Formato aceito neste conversor: DOCX, XLSX, PPTX, HTML ou imagem.")
        return response(office_text_pdf(lines, Path(first_name).stem), "pdf-toolbox-convertido.pdf")
    if number in (45,):
        pages = get_text(first, password)
        return response(make_docx("\n\n".join(pages)), "pdf-toolbox-texto.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
    if number in (49,):
        from openpyxl import Workbook

        book = Workbook()
        sheet = book.active
        for page_number, content in enumerate(get_text(first, password), 1):
            sheet.append(["Página " + str(page_number)])
            for line in content.splitlines():
                sheet.append([line])
        output = io.BytesIO()
        book.save(output)
        return response(output.getvalue(), "pdf-toolbox-texto.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    if number == 50:
        from pptx import Presentation
        from pptx.util import Inches

        source = require_pdf(first, password)
        deck = Presentation()
        deck.slide_width, deck.slide_height = Inches(10), Inches(7.5)
        blank = deck.slide_layouts[6]
        for page in source:
            pix = page.get_pixmap(matrix=fitz.Matrix(1.5, 1.5), alpha=False)
            slide = deck.slides.add_slide(blank)
            scale = min(deck.slide_width / pix.width, deck.slide_height / pix.height)
            width, height = int(pix.width * scale), int(pix.height * scale)
            left, top = int((deck.slide_width - width) / 2), int((deck.slide_height - height) / 2)
            slide.shapes.add_picture(io.BytesIO(pix.tobytes("png")), left, top, width=width, height=height)
        output = io.BytesIO()
        deck.save(output)
        return response(output.getvalue(), "pdf-toolbox-slides.pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation")
    if number in (44, 91, 93):
        suffix = {44: "txt", 91: "txt", 93: "txt"}[number]
        body = "\n\n".join(get_text(first, password))
        return simple_report("Texto extraído", body, "pdf-toolbox-texto." + suffix)
    if number == 51:
        pages = get_text(first, password)
        body = "<!doctype html><meta charset='utf-8'><title>PDF convertido</title>" + "".join("<section><h2>Página " + str(i + 1) + "</h2><pre>" + page.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;") + "</pre></section>" for i, page in enumerate(pages))
        return response(body.encode("utf-8"), "pdf-toolbox.html", "text/html; charset=utf-8")
    if number == 52:
        pages = get_text(first, password)
        body = "\n\n".join("## Página " + str(i + 1) + "\n\n" + page for i, page in enumerate(pages))
        return simple_report("Markdown", body, "pdf-toolbox.md")
    if number == 53:
        source = require_pdf(first, password)
        import base64
        output = io.BytesIO()
        with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
            for page_index, page in enumerate(source):
                pix = page.get_pixmap(matrix=fitz.Matrix(1, 1), alpha=False)
                png = pix.tobytes("png")
                svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + str(pix.width) + '" height="' + str(pix.height) + '"><image width="100%" height="100%" href="data:image/png;base64,' + base64.b64encode(png).decode("ascii") + '"/></svg>'
                archive.writestr("pagina-" + str(page_index + 1) + ".svg", svg.encode("utf-8"))
        return response(output.getvalue(), "pdf-toolbox-paginas-svg.zip", "application/zip")
    if number == 54:
        from PIL import Image

        source = require_pdf(first, password)
        frames = [Image.open(io.BytesIO(page.get_pixmap(matrix=fitz.Matrix(1.5, 1.5), alpha=False).tobytes("png"))).convert("RGB") for page in source]
        output = io.BytesIO()
        frames[0].save(output, format="TIFF", save_all=True, append_images=frames[1:])
        return response(output.getvalue(), "pdf-toolbox.tiff", "image/tiff")
    if number == 57:
        source = require_pdf(first, password)
        source.rewrite_images(dpi_threshold=300, dpi_target=150, quality=78)
        return response(pdf_bytes(source), "pdf-toolbox-imagens-reduzidas.pdf")
    if number in (58, 59, 60, 62, 63):
        source = require_pdf(first, password)
        mode = {57: "downsample", 58: "gray", 59: "bw", 60: "invert", 62: "color", 63: "color"}[number]
        converted = render_image_pdf(source, mode)
        return response(pdf_bytes(converted), "pdf-toolbox-otimizado.pdf")
    if number == 65:
        source = require_pdf(first, password)
        with tempfile.TemporaryDirectory(prefix="pdf-toolbox-") as temp_dir:
            input_path = Path(temp_dir) / "input.pdf"
            output_path = Path(temp_dir) / "output-pdfa.pdf"
            input_path.write_bytes(pdf_bytes(source))
            result = subprocess.run(
                [sys.executable, "-m", "ocrmypdf", "--output-type", "pdfa", "--skip-text", str(input_path), str(output_path)],
                capture_output=True,
                timeout=300,
                check=False
            )
            if result.returncode != 0 or not output_path.exists():
                detail = result.stderr.decode("utf-8", errors="replace")[-700:].strip()
                raise ValueError("Não foi possível gerar PDF/A. Verifique Tesseract e Ghostscript. " + detail)
            return response(output_path.read_bytes(), "pdf-toolbox-pdfa.pdf")
    if number in (61, 64):
        source = require_pdf(first, password)
        return response(pdf_bytes(source, linear=number == 61), "pdf-toolbox-reparado.pdf" if number == 64 else "pdf-toolbox-web.pdf")
    if number == 69:
        source = require_pdf(first, password)
        source.set_metadata({})
        return response(pdf_bytes(source), "pdf-toolbox-sem-metadados.pdf")
    if number == 70:
        if not text:
            raise ValueError("Informe os termos que devem ser censurados, separados por vírgula.")
        source = require_pdf(first, password)
        terms = [term.strip() for term in text.split(",") if term.strip()]
        if not terms:
            raise ValueError("Informe pelo menos um termo para censurar.")
        for page in source:
            for term in terms:
                for rect in page.search_for(term):
                    page.add_redact_annot(rect, fill=(0, 0, 0))
            page.apply_redactions()
        return response(pdf_bytes(source), "pdf-toolbox-censurado.pdf")
    if number in (72, 73, 74, 75):
        if number == 72:
            from pyhanko.pdf_utils.reader import PdfFileReader
            from pyhanko.sign.validation import validate_pdf_signature
            from pyhanko_certvalidator import ValidationContext

            reader = PdfFileReader(io.BytesIO(first))
            import fitz

            protected = fitz.open(stream=first, filetype="pdf")
            needs_password = protected.needs_pass
            if needs_password and not protected.authenticate(password):
                protected.close()
                raise ValueError("A senha não está correta.")
            protected.close()
            if needs_password and not reader.decrypt(password):
                raise ValueError("A senha não está correta.")
            signatures = reader.embedded_signatures
            if not signatures:
                raise ValueError("Este PDF não contém assinaturas digitais para verificar.")
            context = ValidationContext(trust_roots=[], allow_fetching=False)
            results = []
            for signature in signatures:
                status = validate_pdf_signature(signature, context, skip_diff=False)
                results.append({
                    "campo": signature.field_name,
                    "integridade_criptografica": status.intact,
                    "assinatura_valida": status.valid,
                    "certificado_confiavel": status.trusted,
                    "cobertura": str(status.coverage),
                    "alteracoes_permitidas": status.docmdp_ok,
                    "aviso": "A integridade criptográfica foi verificada; certificados confiáveis não foram configurados neste servidor.",
                    "detalhes": status.pretty_print_details()
                })
            return simple_report("Verificação de assinaturas", json.dumps(results, ensure_ascii=False, indent=2), "verificacao-assinaturas.json")
        if number == 73 and len(files) < 2:
            raise ValueError("Selecione dois PDFs para comparar alterações.")
        if number == 73:
            left, right = get_text(files[0][1], password), get_text(files[1][1], password)
            differences = []
            for index in range(max(len(left), len(right))):
                a = left[index] if index < len(left) else "(sem página)"
                b = right[index] if index < len(right) else "(sem página)"
                differences.extend(difflib.unified_diff(a.splitlines(), b.splitlines(), fromfile="PDF A - página " + str(index + 1), tofile="PDF B - página " + str(index + 1), lineterm=""))
            return simple_report("Diferenças de texto", "\n".join(differences) or "Nenhuma diferença de texto encontrada.", "alteracoes-pdf.txt")
        if number == 74:
            from pypdf import PdfWriter

            new_password = form.get("new_password", "")
            if not new_password:
                raise ValueError("Informe uma senha para proteger o PDF.")
            reader = open_pypdf_reader(first, password)
            writer = PdfWriter()
            writer.clone_document_from_reader(reader)
            writer.encrypt(
                user_password=new_password,
                owner_password=form.get("owner_password", "") or new_password,
                permissions_flag=int(form.get("permissions", "-1"))
            )
            output = io.BytesIO()
            writer.write(output)
            return response(output.getvalue(), "pdf-toolbox-permissoes.pdf")
        source = require_pdf(first, password)
        report = {
            "encrypted": source.is_encrypted,
            "pages": len(source),
            "metadata": source.metadata,
            "javascript": bool(getattr(source, "get_javascript", lambda: [])()),
            "attachments": len(source.embfile_names())
        }
        fields = open_pypdf_reader(first, password).get_fields() or {}
        report["signature_fields"] = sum(1 for field in fields.values() if str(field.get("/FT", "")) == "/Sig")
        return simple_report("Relatório de segurança", json.dumps(report, ensure_ascii=False, indent=2), "seguranca-pdf.json")
    if number in (17, 18, 19, 20, 21, 22, 23, 24, 25, 84, 98):
        if not files:
            raise ValueError("Selecione um ou mais PDFs.")
        if number in (17, 18):
            docs = [require_pdf(data, password) for _, data in files]
            output = fitz.open()
            if number == 18:
                for source in docs:
                    output.insert_pdf(source)
            else:
                max_pages = max(len(source) for source in docs)
                for page_index in range(max_pages):
                    for source in docs:
                        if page_index < len(source):
                            output.insert_pdf(source, from_page=page_index, to_page=page_index)
            return response(pdf_bytes(output), "pdf-toolbox-combinado.pdf")
        source = require_pdf(first, password)
        output = fitz.open()
        if number == 19:
            for page_index in reversed(range(len(source))):
                output.insert_pdf(source, from_page=page_index, to_page=page_index)
        elif number == 20:
            chosen = selected_pages(pages_spec, len(source))
            for page_index in range(len(source)):
                output.insert_pdf(source, from_page=page_index, to_page=page_index)
                if page_index in chosen:
                    output.insert_pdf(source, from_page=page_index, to_page=page_index)
        elif number in (21, 22, 23):
            if number == 22:
                chosen = [i for i in range(len(source)) if (i + 1) % 2 == (0 if form.get("parity") == "par" else 1)]
            elif number == 23:
                toc = source.get_toc()
                sections = [(item[2] - 1, item[1]) for item in toc if item[0] == 1 and len(item) > 2 and item[2] > 0]
                sections.sort()
                starts = [section[0] for section in sections]
                if not starts:
                    raise ValueError("Este PDF não contém marcadores de navegação.")
                archive = io.BytesIO()
                with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as bundle:
                    for index, (start, title) in enumerate(sections):
                        end = sections[index + 1][0] - 1 if index + 1 < len(sections) else len(source) - 1
                        part = fitz.open()
                        if end >= start:
                            part.insert_pdf(source, from_page=start, to_page=end)
                            filename = "".join(ch if ch.isalnum() or ch in "-_" else "-" for ch in title).strip("-") or "secao"
                            bundle.writestr(f"{index + 1:02d}-{filename}.pdf", pdf_bytes(part))
                return response(archive.getvalue(), "pdf-toolbox-por-marcadores.zip", "application/zip")
            else:
                chosen = selected_pages(pages_spec, len(source))
            for page_index in chosen:
                output.insert_pdf(source, from_page=page_index, to_page=page_index)
        elif number == 24:
            for page_index, page in enumerate(source):
                bounds = page.rect
                for left, right in ((True, False), (False, True)):
                    target = output.new_page(width=bounds.width / 2, height=bounds.height)
                    clip = fitz.Rect(bounds.x0, bounds.y0, bounds.x0 + bounds.width / 2, bounds.y1) if left else fitz.Rect(bounds.x0 + bounds.width / 2, bounds.y0, bounds.x1, bounds.y1)
                    target.show_pdf_page(target.rect, source, page_index, clip=clip)
        elif number == 25:
            toc = source.get_toc()
            page_number = min(max(1, int(form.get("page", "1"))), len(source))
            toc.append([1, text or "Marcador", page_number])
            source.set_toc(toc)
            return response(pdf_bytes(source), "pdf-toolbox-marcadores.pdf")
        elif number == 84:
            count = len(source)
            landscape = fitz.open()
            padded_count = ((count + 3) // 4) * 4
            for sheet_index in range(padded_count // 4):
                first_index = sheet_index * 2
                last_index = padded_count - first_index - 1
                for side in ([last_index, first_index], [first_index + 1, last_index - 1]):
                    sheet = landscape.new_page(width=842, height=595)
                    for column, page_index in enumerate(side):
                        if page_index < count:
                            rect = fitz.Rect(column * 421, 0, (column + 1) * 421, 595)
                            sheet.show_pdf_page(rect, source, page_index)
            return response(pdf_bytes(landscape), "pdf-toolbox-livreto.pdf")
        elif number == 98:
            for start in range(0, len(source), 4):
                sheet = output.new_page(width=842, height=595)
                for offset, page_index in enumerate(range(start, min(start + 4, len(source)))):
                    column, row = offset % 2, offset // 2
                    rect = fitz.Rect(column * 421, row * 297.5, (column + 1) * 421, (row + 1) * 297.5)
                    sheet.show_pdf_page(rect, source, page_index)
            return response(pdf_bytes(output), "pdf-toolbox-varias-paginas-por-folha.pdf")
        else:
            for page_index, page in enumerate(source):
                out_page = output.new_page(width=page.rect.width, height=page.rect.height)
                cells = [(0, 0), (0.5, 0), (0, 0.5), (0.5, 0.5)]
                for col, row in cells:
                    rect = fitz.Rect(col * page.rect.width, row * page.rect.height, (col + 0.5) * page.rect.width, (row + 0.5) * page.rect.height)
                    out_page.show_pdf_page(rect, source, page_index, clip=fitz.Rect(col * page.rect.width * 2, row * page.rect.height * 2, (col + 0.5) * page.rect.width * 2, (row + 0.5) * page.rect.height * 2))
            return response(pdf_bytes(output), "pdf-toolbox-folheto.pdf")
        return response(pdf_bytes(output), "pdf-toolbox-paginas.pdf")
    if number in (26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40):
        source = require_pdf(first, password)
        if number in (32, 33, 34) and not text:
            raise ValueError("Informe o texto que deseja marcar.")
        page_number = max(1, int(form.get("page", "1"))) - 1
        selected = selected_pages(pages_spec, len(source))
        if number == 39:
            if len(files) < 2:
                raise ValueError("Selecione o PDF base e o PDF de sobreposição.")
            overlay = require_pdf(files[1][1], password)
            for index, page in enumerate(source):
                page.show_pdf_page(page.rect, overlay, min(index, len(overlay) - 1), overlay=True)
        else:
            value = text if number == 26 else (text or "PDF Toolbox")
            for index in selected:
                page = source[index]
                x, y = float(form.get("x", "50")), float(form.get("y", "80"))
                size = float(form.get("size", "18"))
                color = (0.1, 0.1, 0.1)
                if number in (26,):
                    old = form.get("find", "")
                    if not old:
                        raise ValueError("Informe o texto que deseja substituir.")
                    rects = page.search_for(old)
                    for rect in rects:
                        page.add_redact_annot(rect, fill=(1, 1, 1))
                    if rects:
                        page.apply_redactions()
                    for rect in rects:
                        page.insert_text((rect.x0, rect.y1 - 1), value, fontsize=size, color=color)
                elif number in (27, 38):
                    page.insert_text((x, y), value, fontsize=size, color=color)
                elif number in (28,):
                    image_data = files[1][1] if len(files) > 1 else b""
                    if not image_data:
                        raise ValueError("Selecione o PDF e uma imagem.")
                    rect = fitz.Rect(x, y, x + float(form.get("width", "180")), y + float(form.get("height", "120")))
                    page.insert_image(rect, stream=image_data, keep_proportion=True)
                elif number in (30, 31):
                    page.add_text_annot((x, y), value)
                elif number == 32:
                    rects = page.search_for(value)
                    if not rects:
                        raise ValueError("O texto para destacar não foi encontrado nas páginas selecionadas.")
                    page.add_highlight_annot(rects)
                elif number == 33:
                    rects = page.search_for(value)
                    if not rects:
                        raise ValueError("O texto para sublinhar não foi encontrado nas páginas selecionadas.")
                    page.add_underline_annot(rects)
                elif number == 34:
                    rects = page.search_for(value)
                    if not rects:
                        raise ValueError("O texto para riscar não foi encontrado nas páginas selecionadas.")
                    page.add_strikeout_annot(rects)
                elif number == 35 or number == 29:
                    shape = page.new_shape()
                    rect = fitz.Rect(x, y, x + float(form.get("width", "120")), y + float(form.get("height", "60")))
                    if form.get("shape") == "ellipse":
                        shape.draw_oval(rect)
                    else:
                        shape.draw_rect(rect)
                    shape.finish(color=(0.2, 0.6, 0.3), width=2)
                    shape.commit()
                elif number == 37:
                    page.insert_text((page.rect.width / 2, page.rect.height - 24), str(index + 1), fontsize=10, color=color)
                elif number == 36:
                    page.insert_text((page.rect.width / 2, page.rect.height / 2), value, fontsize=size, color=(0.6, 0.6, 0.6))
                elif number == 40:
                    width, height = float(form.get("width", "595")), float(form.get("height", "842"))
                    resized = fitz.open()
                    for page_index, old_page in enumerate(source):
                        new_page = resized.new_page(width=width, height=height)
                        new_page.show_pdf_page(new_page.rect, source, page_index)
                    return response(pdf_bytes(resized), "pdf-toolbox-redimensionado.pdf")
        return response(pdf_bytes(source), "pdf-toolbox-editado.pdf")
    if number in (86, 87, 88):
        from pypdf import PdfReader, PdfWriter

        if number == 88:
            reader = open_pypdf_reader(first, password)
            fields = reader.get_fields() or {}
            values = {name: str(field.get("/V", "")) for name, field in fields.items()}
            return simple_report("Campos do formulário", json.dumps(values, ensure_ascii=False, indent=2), "campos-pdf.json")
        if number == 86:
            reader = open_pypdf_reader(first, password)
            writer = PdfWriter()
            writer.clone_document_from_reader(reader)
            raw_values = form.get("fields", "{}")
            values = json.loads(raw_values)
            if not isinstance(values, dict) or not values:
                raise ValueError("Informe um objeto JSON com os nomes dos campos e seus valores.")
            available_fields = writer.get_fields() or {}
            missing_fields = sorted(set(values) - set(available_fields))
            if missing_fields:
                raise ValueError("Campos não encontrados no formulário: " + ", ".join(missing_fields))
            for page in writer.pages:
                writer.update_page_form_field_values(page, values, auto_regenerate=False)
            output = io.BytesIO()
            writer.write(output)
            result = output.getvalue()
            written_fields = PdfReader(io.BytesIO(result)).get_fields() or {}
            mismatched = []
            for name, value in values.items():
                actual = str(written_fields[name].get("/V", "")) if name in written_fields else ""
                expected = str(value)
                if actual != expected and not (actual.startswith("/") and actual[1:] == expected.lstrip("/")):
                    mismatched.append(name)
            if mismatched:
                raise ValueError("Não foi possível confirmar os valores dos campos: " + ", ".join(mismatched))
            return response(result, "pdf-toolbox-formulario.pdf")
        from reportlab.lib.pagesizes import A4
        from reportlab.pdfgen import canvas

        output = io.BytesIO()
        pdf = canvas.Canvas(output, pagesize=A4)
        pdf.drawString(48, 790, text or "Formulário")
        pdf.acroForm.textfield(name="campo_1", x=48, y=730, width=300, height=24, borderStyle="underlined", forceBorder=True)
        pdf.showPage()
        pdf.save()
        return response(output.getvalue(), "pdf-toolbox-formulario-preenchivel.pdf")
    if number in (89, 90):
        import pytesseract
        from PIL import Image

        if not shutil.which("tesseract"):
            for candidate in (Path("C:/Program Files/Tesseract-OCR/tesseract.exe"), Path("C:/Program Files (x86)/Tesseract-OCR/tesseract.exe")):
                if candidate.is_file():
                    pytesseract.pytesseract.tesseract_cmd = str(candidate)
                    break
        source = require_pdf(first, password)
        language = form.get("language", "por+eng").strip()
        if not language or len(language) > 80 or any(not (char.isalnum() or char in "_+.-") for char in language):
            raise ValueError("Informe códigos de idioma Tesseract válidos, como por+eng.")
        scale = 2
        for page in source:
            if page.get_text("text").strip():
                continue
            pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
            image = Image.open(io.BytesIO(pix.tobytes("png")))
            words = pytesseract.image_to_data(image, lang=language, output_type=pytesseract.Output.DICT)
            for index, word in enumerate(words["text"]):
                value = word.strip()
                if not value:
                    continue
                try:
                    confidence = float(words["conf"][index])
                except (TypeError, ValueError):
                    confidence = -1
                if confidence < 0:
                    continue
                x = float(words["left"][index]) / scale
                y = float(words["top"][index] + words["height"][index]) / scale
                size = max(4, min(14, float(words["height"][index]) / scale))
                page.insert_text((x, y), value, fontsize=size, render_mode=3)
        return response(pdf_bytes(source), "pdf-toolbox-ocr-pesquisavel.pdf")
    if number == 92:
        source = require_pdf(first, password)
        output = io.BytesIO()
        with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
            count = 0
            for page_index, page in enumerate(source):
                for image_index, info in enumerate(page.get_images(full=True)):
                    extracted = source.extract_image(info[0])
                    count += 1
                    archive.writestr("pagina-" + str(page_index + 1) + "-imagem-" + str(image_index + 1) + "." + extracted["ext"], extracted["image"])
        if count == 0:
            raise ValueError("Nenhuma imagem incorporada foi encontrada neste PDF.")
        return response(output.getvalue(), "pdf-toolbox-imagens.zip", "application/zip")
    if number in (94, 95):
        source = require_pdf(first, password)
        if number == 94:
            report = {"pages": len(source), "metadata": source.metadata, "encrypted": source.is_encrypted, "sizes": [{"width": round(page.rect.width, 2), "height": round(page.rect.height, 2)} for page in source]}
            return simple_report("Propriedades do PDF", json.dumps(report, ensure_ascii=False, indent=2), "propriedades-pdf.json")
        rows = ["pagina,largura_pt,altura_pt,orientacao"]
        for index, page in enumerate(source):
            orientation = "paisagem" if page.rect.width > page.rect.height else "retrato"
            rows.append(f"{index + 1},{page.rect.width:.2f},{page.rect.height:.2f},{orientation}")
        return simple_report("Tamanho de páginas", "\n".join(rows), "tamanhos-paginas.csv")
    if number == 100:
        pages = get_text(first, password)
        return response(text_pdf("\n\n".join(pages), "PDF para celular"), "pdf-toolbox-celular.pdf")
    if number == 85:
        source = require_pdf(first, password)
        output = fitz.open()
        for page_index, page in enumerate(source):
            bounds = page.rect
            tile_width, tile_height = bounds.width / 2, bounds.height / 2
            for row in range(2):
                for column in range(2):
                    clip = fitz.Rect(bounds.x0 + column * tile_width, bounds.y0 + row * tile_height, bounds.x0 + (column + 1) * tile_width, bounds.y0 + (row + 1) * tile_height)
                    tile = output.new_page(width=tile_width, height=tile_height)
                    tile.show_pdf_page(tile.rect, source, page_index, clip=clip)
        return response(pdf_bytes(output), "pdf-toolbox-poster-tiles.pdf")
    if number == 99:
        import numpy as np
        from PIL import Image

        source = require_pdf(first, password)
        output = fitz.open()
        for page in source:
            pix = page.get_pixmap(matrix=fitz.Matrix(1.4, 1.4), alpha=False)
            image = Image.open(io.BytesIO(pix.tobytes("png"))).convert("L")
            best_angle, best_score = 0.0, -1.0
            for angle in np.arange(-5.0, 5.01, 0.25):
                candidate = image.rotate(float(angle), resample=Image.Resampling.BILINEAR, fillcolor=255)
                ink = np.asarray(candidate) < 160
                projection = ink.sum(axis=1)
                score = float(projection.var())
                if score > best_score:
                    best_angle, best_score = float(angle), score
            corrected = image.rotate(best_angle, resample=Image.Resampling.BICUBIC, expand=False, fillcolor=255).convert("RGB")
            data = io.BytesIO()
            corrected.save(data, format="JPEG", quality=90)
            target = output.new_page(width=page.rect.width, height=page.rect.height)
            target.insert_image(target.rect, stream=data.getvalue())
        return response(pdf_bytes(output), "pdf-toolbox-endireitado.pdf")
    raise ValueError("Esta ferramenta ainda não tem um processador compatível configurado.")


@app.get("/")
@app.get("/index.html")
def home():
    return send_from_directory(ROOT, "index.html")


@app.get("/manifest.webmanifest")
def web_manifest():
    return send_from_directory(
        ROOT, "manifest.webmanifest", mimetype="application/manifest+json"
    )


@app.get("/sw.js")
def service_worker():
    file_response = send_from_directory(ROOT, "sw.js", mimetype="text/javascript")
    file_response.headers["Service-Worker-Allowed"] = "/"
    file_response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
    return file_response


@app.get("/<path:asset_path>")
def static_asset(asset_path: str):
    if asset_path.split("/", 1)[0] not in {"assets", "css", "js"}:
        abort(404)
    return send_from_directory(ROOT, asset_path)


@app.get("/api/health")
def health():
    return jsonify({"ok": True, "localOnly": True})


@app.post("/api/tools/<int:number>")
def run_tool(number: int):
    try:
        files = uploaded_files()
        result = handle(number, files, request.form)
        return result
    except ValueError as error:
        return jsonify({"error": str(error)}), 400
    except Exception as error:
        app.logger.exception("Tool %s failed", number)
        return jsonify({"error": "Não foi possível concluir esta ferramenta. " + str(error)}), 500


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=8000, debug=False)
