"""notes.py : writes notes.json (sources, origins, notes) read by manifest.mjs"""
import json, os
from pathlib import Path
W = Path(os.environ.get("PROPS_W") or Path(__file__).resolve().parents[2] / "work/props"); wd, rs, gr, ln = "weathered_planks", "rusty_metal_02", "green_metal_rust", "rough_linen"
e = lambda src, note="", origin="": {k: v for k, v in dict(src=src, note=note, origin=origin).items() if v}
veh = "ground centre; wheel nodes have their origin at the hub (spin about local X)"
N = dict(vehicles={
 "corolla": e(["6699e40b", "bb0b9197"], "steering_wheel node, left-hand drive", veh), "hilux": e(["ca196284"], "steering_wheel node", veh), "van": e(["bb0b9197"], "Hiace type; steering_wheel node, right-hand drive", veh),
 "truck": e(["e86a62f4", "own"], "6 wheels (extra wheel_ml, wheel_mr); extra paint material bed_paint; painted side boards", veh), "motorbike": e(["c8c2a4c0"], "wheel_f is a child of fork; steer by rotating fork about its local Y", veh), "zarang": e(["22f4f16b", "own"], "passenger three-wheeler with canopy", veh)},
 nature={"poplar": e(["own", "sakura_bark"], "clump of 5 white stems; LOD2 is a crossed billboard"), "poplar_single": e(["own", "sakura_bark"], "single slim stem, for lanes and windbreaks"), "willow": e(["own", "bark_willow"]), "apricot": e(["own", "sakura_bark"], "with fruit"),
 "shrub_1": e(["wild_rooibos_bush"]), "shrub_2": e(["othonna_cerarioides"]), "shrub_3": e(["shrub_02"]), "grass_1": e(["grass_medium_01"], "green"), "grass_2": e(["grass_medium_02"], "dry"), "wheat": e(["own"], "ripe clump, about 0.5 m wide"), "potato_plant": e(["own"], "in flower")}, animals={}, props={}, hdri={
 "day_clear_2k": dict(src="kloofendal_43d_clear_puresky", note="clear day"), "dusk_2k": dict(src="qwantani_dusk_2_puresky", note="dusk")})
for v in N["nature"].values(): v["note"] = (v.get("note", "") + "; alpha-tested cards, vertex colour holds occlusion").strip("; ")
for i, n in enumerate(("namaqualand_boulder_03", "namaqualand_boulder_04", "namaqualand_boulder_05", "namaqualand_boulder_06", "namaqualand_boulder_02"), 1): N["nature"][f"rock_{i}"] = e([n], "", "ground centre, base sunk 5 percent below y=0")
P = N["props"]
for n, s in dict(relic="6d4c0725", relief="583c2055", sack="74f60f70", sack_potatoes_open="aac1d31b", samovar="f428aa16", kettle="4076e37c", thermos="plastic_thermos", charpai="5dba679f", plastic_chair="plastic_monobloc_chair_01", water_jug="metal_jug", jerrycan="metal_jerrycan", cooking_pot="brass_pot_01", barrel_blue="Barrel_02", barrel_metal="barrel_03", bucket_wood="wooden_bucket_01", tyre="old_tyre", shovel="rusted_spade_01", pickaxe="picke_dirty_01", plastic_crate="plastic_crate_02", chest_wood="wooden_crate_01", step_ladder="wooden_ladder", camera="Camera_01", lantern="Lantern_01", wicker_basket="wicker_basket_02", door_wood="22c55dcf", door_green="9bf4a9a2", satellite_dish="929f056a", bicycle="08d23d38", water_tank_black="11b6ea9c", wheelbarrow="2be2971d", cart_wood="07a97f4e").items(): P[n] = e([s])
P["relic"]["note"] = "Gandharan style head (mission object)"; P["relief"]["note"] = "Gandharan style seated Buddha (mission object)"
own = dict(takht=[wd, ln], sack_pile=["74f60f70"], crate_wood=[wd], crate_potatoes=[wd, "e5184bb3"], crate_tomatoes=[wd, "a64e1ac7"], crate_onions=[wd, "yellow_onion"], market_stall=[wd, ln], market_stall_goods=[wd, ln, "e5184bb3", "a64e1ac7", "yellow_onion"], carpet_flat=[], carpet_rolled=[], carpet_hung=[wd], tea_glass=[], teapot=[], tea_set=[], bread_stack=[ln], hand_cart=[wd, rs], power_pole=[wd, rs, gr], street_lamp=[rs, gr], gate_blue=[gr, rs], gate_green=[gr, rs], window_frame=[wd], window_frame_wood=[wd], scaffolding=[rs, wd], ladder=[wd], tent=[wd, ln], tarp=[], solar_panel=[rs], water_tank=[rs], gas_bottle=[gr, rs], bucket=[], dambura=[wd], tyre_stack=["old_tyre"])
for n, s in own.items(): P[n] = e((["own"] if n not in ("tyre_stack", "sack_pile") else []) + s)
P["gate_blue"].update(note="nodes frame, leaf_l, leaf_r; leaves swing about local Y", origin="ground centre; leaf origins at the hinges"); P["gate_green"].update(P["gate_blue"] | {"src": P["gate_green"]["src"]})
P["dambura"].update(note="stands upright on its bowl, strings face +Z", origin="bottom centre"); P["power_pole"]["note"] = "8.5 m, insulators at 7.25 and 7.95 m"; P["street_lamp"]["note"] = "6.6 m, arm points to +Z; material lamp_glass can be made emissive"
P["ladder"]["note"] = "upright, lean it yourself"
for n in ("carpet_hung", "window_frame", "window_frame_wood"): P[n]["origin"] = "bottom centre"
T = json.loads((W / "build/tex_meta.json").read_text())
T |= {k: dict(tile_m=t, sources=s, note=n) for k, t, s, n in (("cliff_rock", 1.8, ["cliff_side"], "scan is 1.8 m; on big cliffs use 6-10 m plus a second scale"), ("cliff_rock_b", 2.7, ["rock_face_03", "rocky_trail"], "conglomerate"), ("mudbrick", 2.0, ["clay_block_wall"], "16 courses, 8 bricks per tile"), ("mud_plaster", 2.0, ["clay_plaster", "dirt_floor"], "mud with chopped straw"), ("dry_dirt", 4.0, ["dry_ground_rocks"], ""), ("gravel", 2.0, ["rocky_trail"], ""), ("dirt_road", 4.0, ["dry_ground_rocks", "dirt_floor", "rocky_trail"], "wheel tracks run along V, at U=0.30 and 0.70"), ("cracked_asphalt", 3.0, ["acg:Asphalt015", "cracked_concrete"], ""), ("dry_grass", 2.0, ["withered_grass"], ""))}
for t in T.values(): t["sources"] = [s for s in t["sources"] if not s.startswith("own")] or ["own"]
N["textures"] = T
A = N["animals"]
for n, s, v, x in (("donkey", ["bcd3e5f5"], .77, "reshaped and repainted from a horse; clips walk, idle, graze"), ("goat", ["2624ac2c"], .40, "clips walk, idle, graze"), ("sheep", ["67abff74"], .38, "clips walk, idle, graze"), ("dog", ["c421cc55"], .47, "clips walk, idle"), ("chicken", ["e8b022be"], .28, "clips walk, idle, peck")):
    A[n] = e(s, f"{x}; own rig and in-place loops; walk matches {v} m/s at speed 1", "ground, between the feet")
Path(__file__).with_name("notes.json").write_text(json.dumps(N, indent=1))
