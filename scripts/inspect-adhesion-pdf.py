from pathlib import Path
import fitz

candidates = [
    Path("public/Fiche_Adhesion_GAR-00003 (1).pdf"),
    Path("public/Fiche_Adhesion_GAR-00003.pdf"),
]
source = next((p for p in candidates if p.exists()), None)
if source is None:
    print("PDF_SOURCE_NOT_FOUND")
    print("\n".join(str(p) for p in Path("public").glob("*.pdf")))
    raise SystemExit(1)

doc = fitz.open(source)
print("SOURCE", source, "PAGES", len(doc))
for page_number, page in enumerate(doc):
    print("PAGE", page_number + 1, "RECT", tuple(page.rect))
    for block in page.get_text("dict")["blocks"]:
        for line in block.get("lines", []):
            for span in line.get("spans", []):
                text = " ".join(span.get("text", "").split())
                if text:
                    print("TEXT", repr(text), "BOX", tuple(round(v, 2) for v in span["bbox"]),
                          "FONT", span.get("font"), "SIZE", round(span.get("size", 0), 2),
                          "COLOR", span.get("color"))
    for image in page.get_images(full=True):
        print("IMAGE", image[0], "SMASK", image[1], "SIZE", image[2], image[3],
              "RECTS", [tuple(round(v, 2) for v in r) for r in page.get_image_rects(image[0])])
