# pyright: reportUndefinedVariable=false
# Step 10: glass and bezel, two components. The glass is a disc in the top of the recess
# (Z from case_h - glass_t to case_h, 0.1 mm radial play); the bezel ring sits on the case
# top and overlaps the glass edge by 1.4 mm so it holds it down. The glass is 75 % see-through.
FO = adsk.fusion.FeatureOperations

def component(name):
    occ = root.occurrences.addNewComponent(adsk.core.Matrix3D.create())
    occ.component.name = name
    return occ.component

def top_plane(comp):
    pi = comp.constructionPlanes.createInput()
    pi.setByOffset(comp.xYConstructionPlane, VS("case_h"))
    p = comp.constructionPlanes.add(pi)
    p.name = "Case top"
    return p

def circle(sk, r, d_expr):
    c = sk.sketchCurves.sketchCircles.addByCenterRadius(P(0, 0, 0), r)
    sk.geometricConstraints.addCoincident(c.centerSketchPoint, sk.originPoint)
    sk.sketchDimensions.addDiameterDimension(c, P(r * 0.7, r * 0.7, 0)).parameter.expression = d_expr

glass = component("Glass")
sk = glass.sketches.add(top_plane(glass))
sk.name = "Glass outline"
circle(sk, mm(16.9), "dial_d + 0.8 mm")
gi = glass.features.extrudeFeatures.createInput(sk.profiles.item(0), FO.NewBodyFeatureOperation)
gi.setDistanceExtent(False, VS("-glass_t"))
g = glass.features.extrudeFeatures.add(gi)
g.name = "Glass"
gb = g.bodies.item(0)
gb.name = "Glass"
gb.opacity = 0.25

bezel = component("Bezel")
sk = bezel.sketches.add(top_plane(bezel))
sk.name = "Bezel outline"
circle(sk, mm(20), "case_d")
circle(sk, mm(15.5), "dial_d - 2 mm")
ring = max(sk.profiles, key=lambda p: p.areaProperties().area if p.profileLoops.count == 2 else 0)
b = bezel.features.extrudeFeatures.addSimple(ring, VS("bezel_h"), FO.NewBodyFeatureOperation)
b.name = "Bezel"
bb = b.bodies.item(0)
bb.name = "Bezel"
z_top = bb.boundingBox.maxPoint.z
r_out = design.userParameters.itemByName("case_d").value / 2
outer, inner = adsk.core.ObjectCollection.create(), adsk.core.ObjectCollection.create()
for e in bb.edges:
    ge = e.geometry
    if isinstance(ge, adsk.core.Circle3D) and abs(ge.center.z - z_top) < 1e-6:
        (outer if abs(ge.radius - r_out) < 1e-6 else inner).add(e)
ch = bezel.features.chamferFeatures.createInput2()
ch.chamferEdgeSets.addEqualDistanceChamferEdgeSet(outer, VS("0.6 mm"), False)
ch.chamferEdgeSets.addEqualDistanceChamferEdgeSet(inner, VS("0.3 mm"), False)
bezel.features.chamferFeatures.add(ch).name = "Bezel chamfers"
result = {"glass_mm3": round(gb.volume * 1000, 2), "glass_z_mm": [round(gb.boundingBox.minPoint.z * 10, 2), round(gb.boundingBox.maxPoint.z * 10, 2)],
          "bezel_mm3": round(bb.volume * 1000, 2), "bezel_faces": bb.faces.count}
