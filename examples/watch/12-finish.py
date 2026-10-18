# pyright: reportUndefinedVariable=false
# Step 12: finishes from the Fusion Appearance Library, so the parts read apart in the
# frames: satin steel case parts, a blue dial with white marker tops, white hour and minute
# hands, a red second hand and leather straps. The glass keeps its 25 % opacity.
lib = app.materialLibraries.itemByName("Fusion Appearance Library")

def look(name):
    a = design.appearances.itemByName(name)
    return a if a else design.appearances.addByCopy(lib.appearances.itemByName(name), name)

FINISH = {
    "Case": "Stainless Steel - Satin", "Bezel": "Stainless Steel - Satin", "Crown": "Stainless Steel - Satin",
    "Caseback": "Stainless Steel - Satin", "Spring bars": "Stainless Steel - Satin", "Arbor": "Stainless Steel - Satin",
    "Dial": "Paint - Enamel Glossy (Blue)", "Hour hand": "Paint - Enamel Glossy (White)",
    "Minute hand": "Paint - Enamel Glossy (White)", "Second hand": "Paint - Enamel Glossy (Red)",
    "Straps": "Leather - Weathered",
}
done = {}
for comp_name, finish in FINISH.items():
    comp = design.allComponents.itemByName(comp_name)
    for b in comp.bRepBodies:
        b.appearance = look(finish)
    done[comp_name] = finish
# marker tops: the planar faces of the dial 0.3 mm above its top
dial = design.allComponents.itemByName("Dial").bRepBodies.itemByName("Dial")
z_mark = design.userParameters.itemByName("dial_z").value + 0.03
tops = [f for f in dial.faces if isinstance(f.geometry, adsk.core.Plane) and abs(f.pointOnFace.z - z_mark) < 1e-6]
for f in tops:
    f.appearance = look("Paint - Enamel Glossy (White)")
result = {"components": len(done), "marker_tops": len(tops)}
