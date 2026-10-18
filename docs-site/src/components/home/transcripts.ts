/** Real terminal transcripts from Fusion 2705.1.30 on macOS (October 2026), ANSI colours stripped. Do not edit by hand. */
export const transcripts = {
  run: '{\n  "bend_edges": 1,\n  "bed_edges": 4\n}',
  timeline:
    "#  feature       type            health       message\n0  L profile     Sketch          ok\n1  Bracket body  ExtrudeFeature  ok\n2  Hole points   Sketch          ok\n3  Base holes    HoleFeature     ok\n4  Wall hole     HoleFeature     ok\n5  Bend fillet   FilletFeature   ok\n6  Bed chamfer   ChamferFeature  ok",
  bodies:
    "body     where  solid  volume mm³  size mm       min mm       faces\nBracket  root   yes    6168.75     40 x 24 x 30  0 x -12 x 0     16",
  bodies55:
    "body     where  solid  volume mm³  size mm       min mm       faces\nBracket  root   yes    7509.1      55 x 24 x 30  0 x -12 x 0     16",
  params:
    "name         expression  unit  kind\nlength       40 mm       mm    user\nheight       30 mm       mm    user\nwidth        24 mm       mm    user\nthick        4 mm        mm    user\nhole_d       4.5 mm      mm    user\nbend_r       3 mm        mm    user\nbed_chamfer  0.6 mm      mm    user",
  ping: "fusion       2705.1.30\nuser         pieralukasz@gmail.com\ndocument     Untitled\ndesign       parametric\nunits        mm\norientation  Z-up\nbridge       0.1.0",
  doctor:
    "ok    add-in installed        v0.1.0\nok    bridge reachable        Fusion 2705.1.30\nok    running add-in version  v0.1.0\nok    signed in               pieralukasz@gmail.com\nok    orientation             Z-up (affects which plane is the floor)\nconfig: /Users/lukaszpiera/.config/fusionctl",
  interference: "No interference between 1 solid body.",
  apidoc:
    "adsk.fusion.ExtrudeFeatures.addSimple(profile: Base, distance: ValueInput, operation: FeatureOperations) -> adsk.fusion.ExtrudeFeature\n  Creates a basic extrusion that goes from the profile plane the specified distance.\n  profile : The profile argument can be a single Profile, a single planar face, a single SketchText object,\n  or an ObjectCollection consisting of multiple profiles, planar faces, and sketch texts.\n  When an ObjectCollection is used all of the profiles, faces, and sketch texts must be co-planar.\n  This method can only be used to create solid extrusions. To create a surface extrusion you need\n  to use the add method.\n  distance : ValueInput object that defines the extrude distance. A positive value extrudes in the positive direction\n  of the sketch plane and negative value is in the opposite direction.\n  operation : The feature operation to perform.\n  Returns the newly created ExtrudeFeature or null if the creation failed.",
  error:
    'error: Script failed.\nTraceback (script frames only):\n  File "<fusion-cli>", line 4, in <module>\n    root.features.extrudeFeatures.addSimple(sk.profiles.item(1), VS("10 mm"), adsk.fusion.FeatureOperations.NewBodyFeatureOperation)\n                                            ~~~~~~~~~~~~~~~~^^^\nRuntimeError: 3 : Bad index parameter\n--atomic: rolled back 1 timeline item(s): Sketch1',
} as const;
