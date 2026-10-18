# pyright: reportUndefinedVariable=false
# L-bracket for FDM printing, driven by user parameters.
#   fusionctl new && fusionctl run examples/bracket.py --atomic
#   fusionctl params --set hole_d=5.5mm   # M5 clearance instead of M4; the whole model regenerates
#
# Assumes a Z-up document (check `fusionctl ping`): the base lies on XY, the wall rises along +Z.
# The L profile is sketched on the XZ plane, where sketch +Y points to world -Z (verified with
# sketch.sketchToModelSpace), so world height z is written as sketch y = -z.

params = {
    "length": "40 mm",      # base, along X
    "height": "30 mm",      # wall, along Z
    "width": "24 mm",       # along Y
    "thick": "4 mm",
    "hole_d": "4.5 mm",     # M4 clearance, ISO 273 medium
    "bend_r": "3 mm",       # inner fillet: stiffens the bend
    "bed_chamfer": "0.6 mm" # chamfer, not fillet, on edges touching the bed (elephant foot)
}
for name, expr in params.items():
    p = design.userParameters.itemByName(name)
    if p is None:
        design.userParameters.add(name, VS(expr), "mm", "")

def val(name):
    return design.userParameters.itemByName(name).value  # cm, the API's internal unit

L, H, W, T = val("length"), val("height"), val("width"), val("thick")
xz = lambda x, z: P(x, -z, 0)  # world (x, z) -> XZ sketch coordinates

# 1. L profile on XZ, every corner placed, the defining lengths dimensioned to parameters
sk = root.sketches.add(root.xZConstructionPlane)
sk.name = "L profile"
lines = sk.sketchCurves.sketchLines
pts = [xz(0, 0), xz(L, 0), xz(L, T), xz(T, T), xz(T, H), xz(0, H)]
segs = [lines.addByTwoPoints(pts[i], pts[(i + 1) % 6]) for i in range(6)]
for i in range(6):
    segs[i].endSketchPoint.merge(segs[(i + 1) % 6].startSketchPoint)
dims = sk.sketchDimensions
H_ = adsk.fusion.DimensionOrientations.HorizontalDimensionOrientation
V_ = adsk.fusion.DimensionOrientations.VerticalDimensionOrientation
for seg, orient, expr, at in [
    (segs[0], H_, "length", xz(L / 2, -1)),
    (segs[5], V_, "height", xz(-1, H / 2)),
    (segs[1], V_, "thick", xz(L + 1, T / 2)),
]:
    d = dims.addDistanceDimension(seg.startSketchPoint, seg.endSketchPoint, orient, at)
    d.parameter.expression = expr

# 2. Extrude symmetrically across Y by the full width
ext_in = root.features.extrudeFeatures.createInput(sk.profiles.item(0), adsk.fusion.FeatureOperations.NewBodyFeatureOperation)
ext_in.setSymmetricExtent(VS("width"), True)
ext = root.features.extrudeFeatures.add(ext_in)
ext.name = "Bracket body"
body = ext.bodies.item(0)
body.name = "Bracket"

def face_at(normal, pred):
    for f in body.faces:
        ok, n = f.evaluator.getNormalAtPoint(f.pointOnFace)
        if ok and n.isEqualTo(normal) and pred(f.pointOnFace):
            return f
    raise RuntimeError("face not found")

# 3. Two holes through the base. The hole points sit in a sketch on the XY origin plane (the
#    bed), whose axes are the world axes, and are dimensioned from the sketch origin with
#    parameter expressions, so they follow `length`, `thick` and `width` when those change.
#    (A sketch on a body face picks its own axes; a bare point would also stay put on edits.)
#    Pitfall (verified): two points sharing an X cannot both get a horizontal dimension from
#    the origin (VCS_SKETCH_OVER_CONSTRAINTS, with no visible constraint). Dimension the first
#    point fully, give the second only its Y, and tie the X with addVerticalPoints.
hs = root.sketches.add(root.xYConstructionPlane)
hs.name = "Hole points"
pts = adsk.core.ObjectCollection.create()
x0 = T + (L - T) / 2
a = hs.sketchPoints.add(P(x0, -W / 4, 0))
b = hs.sketchPoints.add(P(x0, W / 4, 0))
hs.sketchDimensions.addDistanceDimension(hs.originPoint, a, H_, P(x0, -W / 2 - 0.5, 0)).parameter.expression = "thick + (length - thick) / 2"
for sp in (a, b):
    hs.sketchDimensions.addDistanceDimension(hs.originPoint, sp, V_, P(-1, sp.geometry.y, 0)).parameter.expression = "width / 4"
    pts.add(sp)
hs.geometricConstraints.addVerticalPoints(a, b)
h_in = root.features.holeFeatures.createSimpleInput(VS("hole_d"))
h_in.setPositionBySketchPoints(pts)
# A hole drills against its sketch normal; from the XY plane that is -Z, away from the part,
# so drill in the negative extent direction (+Z, up through the base).
h_in.setAllExtent(adsk.fusion.ExtentDirections.NegativeExtentDirection)
root.features.holeFeatures.add(h_in).name = "Base holes"

# 4. One hole through the wall, from its outer face (x = 0)
outer = face_at(adsk.core.Vector3D.create(-1, 0, 0), lambda p: abs(p.x) < 1e-6)
w_in = root.features.holeFeatures.createSimpleInput(VS("hole_d"))
w_in.setPositionByPoint(outer, P(0, 0, T + (H - T) / 2))
w_in.setAllExtent(adsk.fusion.ExtentDirections.PositiveExtentDirection)
root.features.holeFeatures.add(w_in).name = "Wall hole"

# 5. Inner bend fillet: the straight edge along Y at x = z = thick
def is_y_line_at(e, x, z):
    a, b = e.startVertex.geometry, e.endVertex.geometry
    return abs(a.x - x) < 1e-6 and abs(b.x - x) < 1e-6 and abs(a.z - z) < 1e-6 and abs(b.z - z) < 1e-6

bend = adsk.core.ObjectCollection.create()
for e in body.edges:
    if is_y_line_at(e, T, T):
        bend.add(e)
f_in = root.features.filletFeatures.createInput()
f_in.edgeSetInputs.addConstantRadiusEdgeSet(bend, VS("bend_r"), True)
root.features.filletFeatures.add(f_in).name = "Bend fillet"

# 6. Chamfer the outer edges that touch the print bed (z = 0), excluding hole edges
bed = adsk.core.ObjectCollection.create()
for e in body.edges:
    a, b = e.startVertex.geometry, e.endVertex.geometry
    if abs(a.z) < 1e-6 and abs(b.z) < 1e-6 and e.geometry.objectType.endswith("Line3D"):
        bed.add(e)
c_in = root.features.chamferFeatures.createInput2()
c_in.chamferEdgeSets.addEqualDistanceChamferEdgeSet(bed, VS("bed_chamfer"), True)
root.features.chamferFeatures.add(c_in).name = "Bed chamfer"

result = {"bend_edges": bend.count, "bed_edges": bed.count}
