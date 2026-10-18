# pyright: reportUndefinedVariable=false
# Step 15: turn the hands for one hour from 10:10:30 through the revolute joints and save a
# frame per step from two fixed cameras (3/4 view and top view): the minute hand moves 15
# degrees per frame, the hour hand 1/12 of that, the second hand 60 degrees (four turns).
import math, os
OUT_DIR = "/tmp/demo/turn"          # neutral folder; frames are turn-NN.png and turn-top-NN.png
FRAMES = 24
CAMERAS = {  # eye, target (cm), up, view extents: the same 3/4 camera as the build frames
    "turn": ((6.0, -7.5, 11.0), (0, 0, 0.4), (0, 0, 1), 6.4),
    "turn-top": ((0, 0, 30.0), (0, 0, 0.5), (0, 1, 0), 5.6),
}
os.makedirs(OUT_DIR, exist_ok=True)
root.isJointsFolderLightBulbOn = False            # hide joint glyphs and construction axes/planes
for comp in design.allComponents:
    comp.isConstructionFolderLightBulbOn = False
app.userInterface.activeSelections.clear()
vp = app.activeViewport
joints = {h: root.joints.itemByName(h + " pivot") for h in ("Hour", "Minute", "Second")}
start = {"Hour": (10 + 10.5 / 60) * 30, "Minute": 10.5 * 6, "Second": 180.0}
step = {"Hour": 15 / 12, "Minute": 15.0, "Second": 60.0}
log = []
for i in range(FRAMES + 1):
    clock = {h: (start[h] + i * step[h]) % 360 for h in joints}
    for h, j in joints.items():
        j.jointMotion.rotationValue = -math.radians(clock[h])
    adsk.doEvents()
    for name, (eye, target, up, ext) in CAMERAS.items():
        c = vp.camera
        c.isSmoothTransition = False
        c.cameraType = adsk.core.CameraTypes.OrthographicCameraType
        c.eye, c.target = adsk.core.Point3D.create(*eye), adsk.core.Point3D.create(*target)
        c.upVector = adsk.core.Vector3D.create(*up)
        c.viewExtents = ext
        vp.camera = c
        vp.refresh()
        adsk.doEvents()
        vp.saveAsImageFile(f"{OUT_DIR}/{name}-{i:02d}.png", 1600, 1200)
    log.append({h: round(-math.degrees(j.jointMotion.rotationValue) % 360, 1) for h, j in joints.items()})
result = {"frames": len(log), "first": log[0], "last": log[-1],
          "minute_steps_deg": sorted({round((b["Minute"] - a["Minute"]) % 360, 1) for a, b in zip(log, log[1:])})}
