import sys
from PIL import Image

def analyze_image(path):
    img = Image.open(path).convert('RGBA')
    colors = img.getcolors(maxcolors=100000)
    if colors:
        colors.sort(key=lambda x: x[0], reverse=True)
        print("Top colors (count, RGBA):")
        for count, color in colors[:20]:
            print(f"{count}: {color}")
    else:
        print("Too many colors")

analyze_image(sys.argv[1])