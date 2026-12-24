# Model names

The names being made. `public/assets/models/index.json` says what exists already, with sizes (`size` = x, y, z), `anchor`, tint slots and lights. A design may use a planned name before it exists: it is skipped with a warning until then.

**Kitchen** (`_wood` variant of every cabinet module: oak fronts; tints a fronts, b worktop, c handles): k_base_60 k_base_door_60 k_base_30 k_base_sink_80 k_base_oven_60 k_base_dishwasher_60 k_base_washer_60 k_corner_90 k_wall_60 k_wall_90 k_wall_open_60 k_wall_open_90 k_hood_60 k_tall_pantry_60 k_tall_oven_60 k_fridge_60 k_fridge_90 k_island_180 k_island_120 k_peninsula_120 k_end_panel k_end_panel_left k_fridge_60_panel k_compact_180 k_compact_120. On worktops (height 0.91): c_kettle c_toaster c_coffee c_microwave c_knife_block c_utensils c_boards c_fruit_bowl c_jars c_dish_rack c_plates c_mugs c_cookbook c_pan c_pot c_plants c_wine c_bread
**Laundry**: washer dryer washer_dryer_stack laundry_counter_130 laundry_cabinet_70 utility_sink_60 drying_rack_wall laundry_basket ironing_board
**Bathroom**: toilet_wall toilet_floor vanity_60 vanity_90 vanity_120 basin_corner_40 shower_80x80 shower_120x80 shower_90x90 shower_screen_100 shower_fittings bath_170 bath_freestanding_160 mirror_round_60 mirror_rect_60 mirror_rect_90 mirror_cabinet_60 towel_rail towel_hooks towel_stack toilet_roll toilet_brush bath_mat bath_stool bath_plant_shelf composting_toilet sauna_bench_180 sauna_heater
**Fire**: stove_small stove_tall stove_wide fireplace_linear_120 fireplace_stone_140 fireplace_hanging hearth_plate_90 flue_1m flue_cowl log_basket log_rack_indoor fire_tools
**Stairs and rails**: stair_straight stair_straight_left stair_straight_right stair_spiral_140 stair_alt stair_outside ladder_loft steps_1 steps_2 rail_100 rail_200 rail_glass_100 rail_glass_200 rail_cable_200
**Beds**: bed_queen bed_queen_b bed_king bed_double bed_platform_queen bed_single bed_kid bunk_bed bunk_built_in murphy_queen daybed crib
**Seating**: sofa_160 sofa_200 sofa_240 sofa_l_240 sofa_l_240_left window_seat_180 armchair_a armchair_b lounge_chair pouf ottoman_storage bench_120 bench_160 dining_chair_a dining_chair_b dining_chair_c bar_stool_a bar_stool_b office_chair kid_chair
**Textiles**: rug_120x180 rug_160x230 rug_200x300 rug_kilim_160x230 rug_persian_160x230 rug_round_160 rug_runner_70x240 rug_sheepskin curtain_pair_160 curtain_pair_240 curtain_pair_320 curtain_single_60 curtain_sheer_160 curtain_sheer_240 blind_roller_90 blind_roller_120 blind_wood_90 cushion_a cushion_b cushion_c throw_folded throw_draped pillow_floor
**Tables**: dining_table_120 dining_table_160 dining_table_200 dining_table_round_90 table_foldown_90 coffee_table_a coffee_table_b coffee_table_nest side_table_a side_table_b console_100 desk_120 desk_wall_120 desk_setup nightstand_a nightstand_b nightstand_wall
**Storage**: wardrobe_100 wardrobe_150 wardrobe_200 wardrobe_open_120 dresser_120 bookshelf_80 bookshelf_120 shelf_wall_90 shelf_wall_120 shelf_cube_80 tv_console_160 tv_console_200 tv_55 tv_43 coat_hooks shoe_bench_90 shoe_rack mudroom_120 cabinet_low_120 room_divider_slats_120
**Lighting**: downlight track_light_120 pendant_a pendant_b pendant_c pendant_linear_120 ceiling_disc ceiling_fan sconce_a sconce_b picture_light table_lamp_a table_lamp_b floor_lamp_a floor_lamp_b led_strip_100 string_lights_4m lantern_floor candles
**Decor**: plant_tall_a plant_tall_b plant_mid_a plant_mid_b plant_small_a plant_small_b plant_hanging cactus_pot vase_a vase_b vase_c bowl_a books_stack_a books_stack_b books_row_60 magazines tray_set basket_a basket_blankets clock_wall mirror_full mirror_arch guitar easel_or_telescope toys_box toy_animals globe record_player speaker_pair laptop backpack boots umbrella_stand pet_bed art_a art_b art_c art_d art_e art_f art_g art_h art_gallery_150
**Outside, services**: heat_pump mini_split solar_panel solar_rack_tilted battery_box meter_box water_tank_2000 rain_barrel propane_tanks downpipe_290 gutter_100 satellite_dish vent_pipe
**Outside, living**: lounge_chair_out sofa_out_200 coffee_table_out dining_set_out dining_set_out_2 adirondack sun_lounger hammock firepit firepit_seats hot_tub bbq umbrella_out planter_long_120 planter_square planter_herbs pots_group doormat bench_out outdoor_shower string_pole pergola_300x240 screen_slats_120 awning_240 green_wall_120 firepit_stone hose_wall watering_can
**Outside, lights and life**: light_wall_out light_bollard light_step light_path lantern_out bike kayak canoe_rack firewood_stack_200 chopping_block garden_tools wheelbarrow mailbox boots_out snow_shovel sled car_suv trailer_small car_covered stepping_stones path_gravel_edge_200 fence_100 fence_post gate_out
**Container parts** (placed by the generator): iso_corner iso_doors_hc iso_doors_open iso_decals iso_decals_side iso_vent pier_30 pier_45 pier_screw_45 skid_beam_100

## Placing the outside models (all of them exist)
- `awning_240`: its origin is its underside; mount it 2.2 m or higher. `garden_tools`: height 0 is the floor.
- `fence_100` has a post at one end only: close every run with a `fence_post`.
- `string_pole` gives no light itself: hang `string_lights_4m` from its hook (2.52 m high).
- `car_suv` is for the background, 10 m or more from the house and the tour; nearer, use `car_covered` or no car. `green_wall_120` and gravel look plain from close by: keep them away from doors and terraces where the camera passes.
- `chopping_block`, `firewood_stack_200` and `dining_set_out_2` are heavy to load: one of each at most.

## Placing kitchens, bathrooms and stairs
- Wall units hang at 1.40 m, the hood at 1.55, `drying_rack_wall` at 1.35 (`place_y` in the sidecar). `c_pan` and `c_pot` on the hob stand at 0.916.
- `k_corner_90` is an L in 0.90 x 0.90 with the room's corner at (-0.45, 0): runs continue at x = +0.45 facing +Z, and at z = 0.90 turned by +90. For a right-hand corner turn it by -90.
- `k_end_panel` closes the right end of a run, `k_end_panel_left` the left one. Islands and the peninsula have their origin in the middle and seats on +Z; the peninsula's -X end goes to the wall.
- `k_fridge_60` is steel; `k_fridge_60_panel` (painted) and `k_fridge_60_wood` are built in. Hood and taps take the colour of the handles (tint c).
- Showers bring their own tiled panels on the back and the -X wall. The fittings are black steel. Tints: a front of `vanity_60`, b tiles and second towel, c towels.
- `stair_straight_left` and `_right` name the side of the balustrade going up; the other side goes against a wall. `ladder_loft` and `stair_alt` do not meet the code.
- Wall pieces of the decor set carry `mount`, a suggested height, in their sidecar. `easel_or_telescope` is a telescope.
- Heavy to load or draw, one of each at most: `laundry_counter_130`, `wardrobe_open_120`, `k_wall_open_90`, `sofa_l_240`.
