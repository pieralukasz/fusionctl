# pyright: reportUndefinedVariable=false
# Analog watch, step 1: the numbers. Every later step reads these by name, so
# `fusionctl params --set case_d=36mm` (or case_h, lug_w, ...) rebuilds the watch.
# Z-up: the dial faces +Z, 12 o'clock is +Y, the crown sits at 3 o'clock (+X).
for name, expr in {
    "case_d": "40 mm",                 # case diameter
    "case_h": "10 mm",                 # case height (bottom at Z = 0)
    "pocket_d": "4 mm",                # depth of the dial recess from the case top
    "dial_d": "case_d - 7 mm",         # dial diameter (recess is 1 mm wider)
    "dial_t": "0.5 mm",                # dial thickness
    "dial_z": "case_h - pocket_d + dial_t",  # top face of the dial
    "lug_w": "20 mm",                  # strap width = gap between the lugs
    "lug_t": "2.4 mm",                 # lug thickness (X)
    "lug_l": "7 mm",                   # how far a lug sticks out past the case
    "lug_h": "6 mm",                   # lug height (Z)
    "lug_z": "2 mm",                   # lug underside above the case bottom
    "bar_d": "1.2 mm",                 # spring-bar hole
    "cb_h": "1.5 mm",                  # caseback thickness, under the case
    "crown_d": "5 mm",
    "crown_l": "3 mm",
    "bezel_h": "1.2 mm",
    "glass_t": "0.8 mm",
    "hand_t": "0.3 mm",                # hand thickness
    "hand_gap": "0.2 mm",              # air between hand layers
    "hour_l": "dial_d * 0.28",
    "min_l": "dial_d * 0.40",
    "sec_l": "dial_d * 0.43",
}.items():
    if design.userParameters.itemByName(name) is None:
        design.userParameters.add(name, VS(expr), "mm", "")
result = {p.name: f"{p.expression} = {round(p.value * 10, 3)} mm" for p in design.userParameters}
