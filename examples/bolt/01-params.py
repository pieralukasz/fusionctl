# pyright: reportUndefinedVariable=false
# M8 hex bolt, step 1: the numbers. Every later step reads these, so
# `fusionctl params --set length=30mm` rebuilds the whole bolt.
for name, expr in {
    "d": "8 mm",            # nominal diameter (M8)
    "length": "20 mm",      # shank length under the head
    "head_af": "13 mm",     # hex across flats (ISO 4017)
    "head_h": "5.5 mm",     # head height (ISO 4017)
    "tip": "0.8 mm",        # lead-in chamfer at the tip
}.items():
    if design.userParameters.itemByName(name) is None:
        design.userParameters.add(name, VS(expr), "mm", "")
result = {p.name: p.expression for p in design.userParameters}
