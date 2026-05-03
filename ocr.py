import sys
try:
    from PIL import Image
    import pytesseract
    img = Image.open(sys.argv[1])
    print(pytesseract.image_to_string(img))
except Exception as e:
    print(e)
