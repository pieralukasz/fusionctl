# pyright: reportUndefinedVariable=false
# Step 5: crown at 3 o'clock (+X), its own component: a stem, a chamfered crown and an
# 18-groove knurl made with a native circular pattern. The case gets a blind Hole for the stem.
FO = adsk.fusion.FeatureOperations
DO = adsk.fusion.DimensionOrientations
occ = root.occurrences.addNewComponent(adsk.core.Matrix3D.create())
crown = occ.component
crown.name = "Crown"

def yz_plane(comp, expr, name):
    pi = comp.constructionPlanes.createInput()
    pi.setByOffset(comp.yZConstructionPlane, VS(expr))
    p = comp.constructionPlanes.add(pi)
    p.name = name
    return p

def axis_circle(comp, plane, d_expr, name, r_guess):
    # YZ-based sketch: sketch X = world -Z. Centre at world Z = case_h / 2, Y = 0.
    sk = comp.sketches.add(plane)
    sk.name = name
    c = sk.sketchCurves.sketchCircles.addByCenterRadius(P(-mm(5), 0, 0), r_guess)
    sd = sk.sketchDimensions
    sd.addDiameterDimension(c, P(-mm(9), mm(4), 0)).parameter.expression = d_expr
    sd.addDistanceDimension(sk.originPoint, c.centerSketchPoint, DO.HorizontalDimensionOrientation, P(-mm(3), -mm(4), 0)).parameter.expression = "case_h / 2"
    sk.geometricConstraints.addHorizontalPoints(sk.originPoint, c.centerSketchPoint)
    return sk

stem_sk = axis_circle(crown, yz_plane(crown, "case_d / 2 - 1 mm", "Stem start"), "2 mm", "Stem circle", mm(1))
ext = crown.features.extrudeFeatures.addSimple(stem_sk.profiles.item(0), VS("1.6 mm"), FO.NewBodyFeatureOperation)
ext.name = "Stem"
body = ext.bodies.item(0)
body.name = "Crown"
crown_sk = axis_circle(crown, yz_plane(crown, "case_d / 2 + 0.6 mm", "Crown start"), "crown_d", "Crown outline", mm(2.5))
ji = crown.features.extrudeFeatures.createInput(crown_sk.profiles.item(0), FO.JoinFeatureOperation)
ji.setDistanceExtent(False, VS("crown_l"))
ji.participantBodies = [body]
crown.features.extrudeFeatures.add(ji).name = "Crown"

# chamfer the outer end edge (the circle with the largest X)
x_end = body.boundingBox.maxPoint.x
edges = adsk.core.ObjectCollection.create()
for e in body.edges:
    if isinstance(e.geometry, adsk.core.Circle3D) and abs(e.geometry.center.x - x_end) < 1e-6:
        edges.add(e)
ch = crown.features.chamferFeatures.createInput2()
ch.chamferEdgeSets.addEqualDistanceChamferEdgeSet(edges, VS("0.4 mm"), False)
crown.features.chamferFeatures.add(ch).name = "Crown chamfer"

# one knurl groove: a 0.7 mm circle on the crown rim, cut back along -X over the crown length
end_plane = yz_plane(crown, "case_d / 2 + 0.6 mm + crown_l", "Crown end")
gsk = crown.sketches.add(end_plane)
gsk.name = "Groove circle"
g = gsk.sketchCurves.sketchCircles.addByCenterRadius(P(-mm(7.5), 0, 0), mm(0.35))
gsd = gsk.sketchDimensions
gsd.addDiameterDimension(g, P(-mm(8.5), mm(1), 0)).parameter.expression = "0.7 mm"
gsd.addDistanceDimension(gsk.originPoint, g.centerSketchPoint, DO.HorizontalDimensionOrientation, P(-mm(4), -mm(2), 0)).parameter.expression = "case_h / 2 + crown_d / 2"
gsk.geometricConstraints.addHorizontalPoints(gsk.originPoint, g.centerSketchPoint)
groove_profile = min(gsk.profiles, key=lambda p: p.areaProperties().area)
ci = crown.features.extrudeFeatures.createInput(groove_profile, FO.CutFeatureOperation)
ci.setDistanceExtent(False, VS("-crown_l"))
ci.participantBodies = [body]
groove = crown.features.extrudeFeatures.add(ci)
groove.name = "Knurl groove"
crown_face = max((f for f in body.faces if isinstance(f.geometry, adsk.core.Cylinder)), key=lambda f: f.geometry.radius)
ai = crown.constructionAxes.createInput()
ai.setByCircularFace(crown_face)
axis = crown.constructionAxes.add(ai)
axis.name = "Crown axis"
ents = adsk.core.ObjectCollection.create(); ents.add(groove)
pi = crown.features.circularPatternFeatures.createInput(ents, axis)
pi.quantity = V(18)
pi.totalAngle = VS("360 deg")
crown.features.circularPatternFeatures.add(pi).name = "Knurl"

# stem hole in the case: blind native Hole, 0.1 mm radial and 0.2 mm axial clearance around the stem
case = design.allComponents.itemByName("Case")
cbody = case.bRepBodies.itemByName("Case")
hp = yz_plane(case, "case_d / 2 + 1 mm", "Stem hole plane")
hsk = case.sketches.add(hp)
hsk.name = "Stem hole centre"
pt = hsk.sketchPoints.add(P(-mm(5), 0, 0))
hsk.sketchDimensions.addDistanceDimension(hsk.originPoint, pt, DO.HorizontalDimensionOrientation, P(-mm(3), -mm(3), 0)).parameter.expression = "case_h / 2"
hsk.geometricConstraints.addHorizontalPoints(hsk.originPoint, pt)
pts = adsk.core.ObjectCollection.create(); pts.add(pt)
hi = case.features.holeFeatures.createSimpleInput(VS("2.2 mm"))
hi.setPositionBySketchPoints(pts)
hi.setDistanceExtent(VS("2.2 mm"))
hi.participantBodies = [cbody]
case.features.holeFeatures.add(hi).name = "Stem hole"
result = {"crown_volume_mm3": round(body.volume * 1000, 3), "crown_faces": body.faces.count,
          "crown_bbox_mm": [round(v * 10, 2) for v in body.boundingBox.minPoint.asArray() + body.boundingBox.maxPoint.asArray()],
          "case_volume_mm3": round(cbody.volume * 1000, 2)}
