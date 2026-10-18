# pyright: reportUndefinedVariable=false
# Step 14: set the time to 10:10:30 by driving the revolute joints. Clockwise seen from
# above (+Z) is a negative rotation about Z. Reads back each hand tip in world space and
# measures the air between the hand layers, the dial, the glass and the arbor.
import math
H, M, S = 10, 10, 30
angles = {  # clockwise degrees from 12 o'clock
    "Hour": (H % 12 + M / 60 + S / 3600) * 30,
    "Minute": (M + S / 60) * 6,
    "Second": S * 6,
}
occ = {o.component.name: o for o in root.occurrences}
length = {"Hour": "hour_l", "Minute": "min_l", "Second": "sec_l"}
out = {}
for hand, deg in angles.items():
    j = root.joints.itemByName(hand + " pivot")
    j.jointMotion.rotationValue = -math.radians(deg)
    adsk.doEvents()
    o = occ[hand + " hand"]
    tip = adsk.core.Point3D.create(0, design.userParameters.itemByName(length[hand]).value, 0)
    tip.transformBy(o.transform2)
    out[hand] = {"set_deg": round(deg, 2),
                 "joint_deg": round(-math.degrees(j.jointMotion.rotationValue), 2),
                 "tip_clock_deg": round(math.degrees(math.atan2(tip.x, tip.y)) % 360, 2),
                 "tip_xy_mm": [round(tip.x * 10, 2), round(tip.y * 10, 2)]}

# clearances at this pose, measured on the assembly-context bodies (mm)
def body(comp):
    return occ[comp].bRepBodies.item(0)
gaps = {}
for a, b in (("Dial", "Hour hand"), ("Hour hand", "Minute hand"), ("Minute hand", "Second hand"),
             ("Second hand", "Glass"), ("Arbor", "Hour hand"), ("Arbor", "Minute hand"), ("Arbor", "Second hand")):
    gaps[f"{a} / {b}"] = round(app.measureManager.measureMinimumDistance(body(a), body(b)).value * 10, 3)
out["clearance_mm"] = gaps
result = out
