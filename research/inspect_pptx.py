import os
import sys
sys.stdout.reconfigure(encoding='utf-8')
from pptx import Presentation
from pptx.util import Pt
from pptx.dml.color import RGBColor

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
prs = Presentation(os.path.join(BASE_DIR, "Template prezentare (1).pptx"))

for si, sl in enumerate(prs.slides):
    print(f'\n=== Slide {si+1} ===')
    for shape in sl.shapes:
        print(f'  Shape: {shape.name}')
        if shape.has_text_frame:
            tf = shape.text_frame
            for pi, para in enumerate(tf.paragraphs):
                for ri, run in enumerate(para.runs):
                    font = run.font
                    try:
                        color = str(font.color.rgb) if font.color and font.color.type else 'inherited'
                    except Exception:
                        color = 'inherited'
                    print(f'    Para {pi}, Run {ri}: text="{run.text}" size={font.size} bold={font.bold} color={color}')
