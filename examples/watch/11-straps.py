# pyright: reportUndefinedVariable=false
# Step 11: strap stubs and spring bars. A 3 mm strap end between the 12 o'clock lugs with
# a rounded tail and a native Hole for the bar, mirrored to 6 o'clock; a 1.0 mm spring bar
# in each 1.2 mm lug hole, ending 0.3 mm inside the outer lug faces.
FO = adsk.fusion.FeatureOperations
DO = adsk.fusion.DimensionOrientations
BAR_Y, BAR_Z = "case_d / 2 + lug_l - 2 mm", "lug_z + lug_h / 2"

def component(name):
    occ = root.occurrences.addNewComponent(adsk.core.Matrix3D.create())
    occ.component.name = name
    return occ.component

def plane(comp, base, expr, name):
    pi = comp.constructionPlanes.createInput()
    pi.setByOffset(base, VS(expr))
    p = comp.constructionPlanes.add(pi)
    p.name = name
    return p

def bar_point(sk, pt):
    # YZ-based sketch: sketch X = world -Z, sketch Y = world +Y
    sd = sk.sketchDimensions
    sd.addDistanceDimension(sk.originPoint, pt, DO.HorizontalDimensionOrientation, P(-mm(2), mm(28), 0)).parameter.expression = BAR_Z
    sd.addDistanceDimension(sk.originPoint, pt, DO.VerticalDimensionOrientation, P(mm(3), mm(12), 0)).parameter.expression = BAR_Y

strap = component("Straps")
sk = strap.sketches.add(plane(strap, strap.xYConstructionPlane, BAR_Z + " - 1.5 mm", "Strap underside"))
sk.name = "Strap outline"
lines = sk.sketchCurves.sketchLines.addTwoPointRectangle(P(-mm(9.7), mm(23.2), 0), P(mm(9.7), mm(39), 0))
gc, sd = sk.geometricConstraints, sk.sketchDimensions
for i, ln in enumerate(lines):
    (gc.addHorizontal if i % 2 == 0 else gc.addVertical)(ln)
near = min(lines, key=lambda ln: ln.startSketchPoint.geometry.y + ln.endSketchPoint.geometry.y)
right = max(lines, key=lambda ln: ln.startSketchPoint.geometry.x + ln.endSketchPoint.geometry.x)
corner = max((near.startSketchPoint, near.endSketchPoint), key=lambda p: p.geometry.x)
sd.addDistanceDimension(sk.originPoint, corner, DO.HorizontalDimensionOrientation, P(mm(5), mm(20), 0)).parameter.expression = "lug_w / 2 - 0.3 mm"
sd.addDistanceDimension(sk.originPoint, corner, DO.VerticalDimensionOrientation, P(mm(12), mm(12), 0)).parameter.expression = BAR_Y + " - 1.8 mm"
sd.addDistanceDimension(near.startSketchPoint, near.endSketchPoint, DO.HorizontalDimensionOrientation, P(0, mm(21), 0)).parameter.expression = "lug_w - 0.6 mm"
sd.addDistanceDimension(right.startSketchPoint, right.endSketchPoint, DO.VerticalDimensionOrientation, P(mm(12), mm(30), 0)).parameter.expression = "16 mm"
assert sk.isFullyConstrained and sk.profiles.count == 1
ext = strap.features.extrudeFeatures.addSimple(sk.profiles.item(0), VS("3 mm"), FO.NewBodyFeatureOperation)
ext.name = "Strap"
body = ext.bodies.item(0)
body.name = "Strap 12"
y_far = body.boundingBox.maxPoint.y
tail = adsk.core.ObjectCollection.create()
for e in body.edges:
    ge = e.geometry
    if isinstance(ge, adsk.core.Line3D) and abs(ge.startPoint.y - y_far) < 1e-6 and abs(ge.endPoint.y - y_far) < 1e-6 \
            and abs(ge.startPoint.x - ge.endPoint.x) < 1e-6:
        tail.add(e)
fi = strap.features.filletFeatures.createInput()
fi.isRollingBall = True
fi.addConstantRadiusEdgeSet(tail, VS("4 mm"), False)
tail_fillet = strap.features.filletFeatures.add(fi)
tail_fillet.name = "Strap tail"
hs = strap.sketches.add(plane(strap, strap.yZConstructionPlane, "lug_w / 2", "Strap side"))
hs.name = "Strap bar centre"
pt = hs.sketchPoints.add(P(-mm(5), mm(25), 0))
bar_point(hs, pt)
pts = adsk.core.ObjectCollection.create(); pts.add(pt)
hi = strap.features.holeFeatures.createSimpleInput(VS("bar_d"))
hi.setPositionBySketchPoints(pts)
hi.setAllExtent(adsk.fusion.ExtentDirections.PositiveExtentDirection)
hi.participantBodies = [body]
hole = strap.features.holeFeatures.add(hi)
hole.name = "Strap bar hole"
feats = adsk.core.ObjectCollection.create()
for f in (ext, tail_fillet, hole):
    feats.add(f)
strap.features.mirrorFeatures.add(strap.features.mirrorFeatures.createInput(feats, strap.xZConstructionPlane)).name = "Strap 6"
min(strap.bRepBodies, key=lambda b: b.boundingBox.minPoint.y).name = "Strap 6"

bars = component("Spring bars")
bs = bars.sketches.add(plane(bars, bars.yZConstructionPlane, "-(lug_w / 2 + lug_t - 0.3 mm)", "Bar start"))
bs.name = "Bar circle"
c = bs.sketchCurves.sketchCircles.addByCenterRadius(P(-mm(5), mm(25), 0), mm(0.5))
bs.sketchDimensions.addDiameterDimension(c, P(-mm(6), mm(27), 0)).parameter.expression = "1 mm"
bar_point(bs, c.centerSketchPoint)
be = bars.features.extrudeFeatures.addSimple(bs.profiles.item(0), VS("lug_w + 2 * lug_t - 0.6 mm"), FO.NewBodyFeatureOperation)
be.name = "Spring bar"
be.bodies.item(0).name = "Spring bar 12"
feats = adsk.core.ObjectCollection.create(); feats.add(be)
bars.features.mirrorFeatures.add(bars.features.mirrorFeatures.createInput(feats, bars.xZConstructionPlane)).name = "Spring bar 6"
min(bars.bRepBodies, key=lambda b: b.boundingBox.minPoint.y).name = "Spring bar 6"
result = {c.name: [(b.name, round(b.volume * 1000, 2), [round(v * 10, 2) for v in b.boundingBox.minPoint.asArray() + b.boundingBox.maxPoint.asArray()])
                   for b in c.bRepBodies] for c in (strap, bars)}
