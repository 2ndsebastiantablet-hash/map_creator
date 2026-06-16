export const SHAPE_CATEGORIES = [
  'Basic',
  'Architecture',
  'Decoration',
  'Lab/industrial',
  'Outdoor/theme park',
  'Utility/markers'
];

const shape = (id, name, category, kind, dimensions, options = {}) => ({
  id,
  name,
  category,
  kind,
  dimensions: { x: dimensions[0], y: dimensions[1], z: dimensions[2] },
  color: options.color,
  defaultCollision: options.defaultCollision ?? category !== 'Decoration',
  supportsTexture: options.supportsTexture ?? true,
  sortOrder: options.sortOrder ?? 0
});

const basic = [
  ['cube', 'Cube', 'box', [1, 1, 1]],
  ['small_cube', 'Small cube', 'box', [0.55, 0.55, 0.55]],
  ['large_cube', 'Large cube', 'box', [1.8, 1.8, 1.8]],
  ['rectangular_box', 'Rectangular box', 'box', [1.8, 1, 1.2]],
  ['floor_tile', 'Floor tile', 'box', [2.4, 0.12, 2.4]],
  ['wide_floor_tile', 'Wide floor tile', 'box', [3.8, 0.12, 2.1]],
  ['thin_floor_strip', 'Thin floor strip', 'box', [3.4, 0.1, 0.62]],
  ['platform', 'Platform', 'box', [2.8, 0.45, 2.2]],
  ['low_platform', 'Low platform', 'box', [2.2, 0.25, 2.2]],
  ['round_platform', 'Round platform', 'cylinder', [1.35, 0.35, 1.35]],
  ['oval_platform', 'Oval platform', 'cylinder', [1.7, 0.32, 1.05]],
  ['sphere', 'Sphere', 'sphere', [0.75, 0.75, 0.75]],
  ['half_sphere', 'Half sphere', 'half-sphere', [0.85, 0.45, 0.85]],
  ['oval', 'Oval', 'sphere', [1.25, 0.7, 0.85]],
  ['capsule', 'Capsule', 'capsule', [0.55, 1.6, 0.55]],
  ['cylinder', 'Cylinder', 'cylinder', [0.72, 1.25, 0.72]],
  ['tall_cylinder', 'Tall cylinder', 'cylinder', [0.45, 2.4, 0.45]],
  ['short_cylinder', 'Short cylinder', 'cylinder', [0.95, 0.55, 0.95]],
  ['cone', 'Cone', 'cone', [0.75, 1.35, 0.75]],
  ['pyramid', 'Pyramid', 'pyramid', [0.9, 1.25, 0.9]],
  ['triangular_prism', 'Triangular prism', 'triangular-prism', [1.25, 1, 1.25]],
  ['wedge', 'Wedge', 'wedge', [1.45, 0.9, 1.2]],
  ['ramp', 'Ramp', 'wedge', [2.2, 0.8, 1.5]],
  ['stairs_block', 'Stairs block', 'stairs', [2, 1.2, 1.6]],
  ['rod', 'Rod', 'cylinder', [0.18, 1.8, 0.18]],
  ['pole', 'Pole', 'cylinder', [0.24, 2.6, 0.24]],
  ['flat_panel', 'Flat panel', 'box', [1.9, 0.12, 1.2]],
  ['upright_panel', 'Upright panel', 'box', [1.4, 1.8, 0.16]],
  ['low_bar', 'Low bar', 'box', [2.2, 0.22, 0.28]],
  ['tall_bar', 'Tall bar', 'box', [0.32, 2.1, 0.32]]
];

const architecture = [
  ['wall', 'Wall', 'box', [3, 2.4, 0.36]],
  ['thin_wall', 'Thin wall', 'box', [3, 2.2, 0.18]],
  ['thick_wall', 'Thick wall', 'box', [3, 2.6, 0.72]],
  ['half_wall', 'Half wall', 'box', [2.8, 1.2, 0.36]],
  ['corner_wall', 'Corner wall', 'corner-wall', [2.4, 2.3, 2.4]],
  ['door_frame', 'Door frame', 'door-frame', [1.8, 2.35, 0.35]],
  ['window_frame', 'Window frame', 'window-frame', [1.8, 1.5, 0.28]],
  ['archway', 'Archway', 'archway', [2.2, 2.65, 0.35]],
  ['pillar', 'Pillar', 'cylinder', [0.42, 2.6, 0.42]],
  ['column', 'Column', 'column', [0.58, 2.65, 0.58]],
  ['beam', 'Beam', 'box', [3.4, 0.34, 0.42]],
  ['rail', 'Rail', 'rail', [2.6, 0.85, 0.28]],
  ['fence_segment', 'Fence segment', 'fence', [2.8, 1.25, 0.22]],
  ['gate', 'Gate', 'gate', [2.6, 1.55, 0.25]],
  ['barrier', 'Barrier', 'box', [2.4, 0.85, 0.45]],
  ['ceiling_panel', 'Ceiling panel', 'box', [2.8, 0.1, 2.8]],
  ['floor_panel', 'Floor panel', 'box', [2.8, 0.1, 2.8]],
  ['stair_step', 'Stair step', 'box', [1.8, 0.32, 0.65]],
  ['ramp_panel', 'Ramp panel', 'wedge', [2.4, 0.65, 1.4]],
  ['platform_block', 'Platform block', 'box', [2.5, 0.75, 2.5]],
  ['bridge_segment', 'Bridge segment', 'box', [3.6, 0.34, 1.4]],
  ['low_fence', 'Low fence', 'fence', [2.4, 0.8, 0.18]],
  ['tall_fence', 'Tall fence', 'fence', [2.4, 1.8, 0.22]],
  ['support_post', 'Support post', 'box', [0.34, 2.3, 0.34]],
  ['roof_slab', 'Roof slab', 'box', [3.2, 0.28, 2.2]],
  ['awning_panel', 'Awning panel', 'wedge', [2.8, 0.42, 1.2]],
  ['threshold_strip', 'Threshold strip', 'box', [1.9, 0.14, 0.42]],
  ['lintel_block', 'Lintel block', 'box', [2.2, 0.38, 0.42]],
  ['side_buttress', 'Side buttress', 'box', [0.55, 1.8, 0.7]],
  ['catwalk_segment', 'Catwalk segment', 'box', [3.2, 0.22, 1.2]]
];

const decoration = [
  ['heart', 'Heart', 'heart', [1.2, 1.2, 0.22]],
  ['star', 'Star', 'star', [1.25, 1.25, 0.22]],
  ['diamond', 'Diamond', 'diamond', [1.1, 1.1, 0.28]],
  ['gem', 'Gem', 'gem', [1, 1.2, 1]],
  ['crystal', 'Crystal', 'crystal', [0.9, 1.6, 0.9]],
  ['ring', 'Ring', 'torus', [0.8, 0.16, 0.8]],
  ['torus', 'Torus', 'torus', [0.9, 0.18, 0.9]],
  ['crescent', 'Crescent', 'crescent', [1.2, 1.2, 0.2]],
  ['cross', 'Cross', 'cross', [1.3, 1.3, 0.24]],
  ['plus_sign', 'Plus sign', 'cross', [1.2, 1.2, 0.2]],
  ['x_shape', 'X shape', 'x-shape', [1.25, 1.25, 0.22]],
  ['arrow', 'Arrow', 'arrow', [1.5, 0.9, 0.24]],
  ['sign_board', 'Sign board', 'box', [1.8, 1.05, 0.16]],
  ['picture_frame', 'Picture frame', 'window-frame', [1.7, 1.25, 0.18]],
  ['plaque', 'Plaque', 'box', [1.4, 0.7, 0.18]],
  ['banner_panel', 'Banner panel', 'box', [1.9, 0.8, 0.12]],
  ['flag', 'Flag', 'flag', [1.7, 1.25, 0.12]],
  ['chevron', 'Chevron', 'chevron', [1.4, 0.9, 0.2]],
  ['target_ring', 'Target ring', 'target-ring', [1.15, 0.16, 1.15]],
  ['sigil_tile', 'Symbol tile', 'sigil-tile', [1.3, 0.16, 1.3]]
];

const industrial = [
  ['lab_table', 'Lab table', 'table', [2.3, 1.0, 1.15]],
  ['workbench', 'Workbench', 'table', [2.8, 1.05, 1.2]],
  ['console_bank', 'Console bank', 'console', [2.4, 1.25, 0.7]],
  ['control_panel', 'Control panel', 'wedge', [1.8, 0.75, 0.9]],
  ['server_rack', 'Server rack', 'box', [0.85, 2.2, 0.65]],
  ['equipment_crate', 'Equipment crate', 'box', [1.3, 0.9, 1.0]],
  ['stacked_crates', 'Stacked crates', 'stacked-boxes', [1.5, 1.7, 1.2]],
  ['storage_bin', 'Storage bin', 'box', [1.5, 0.75, 1]],
  ['machine_core', 'Machine core', 'cylinder', [0.85, 1.45, 0.85]],
  ['round_tank', 'Round tank', 'cylinder', [0.95, 1.8, 0.95]],
  ['pipe_straight', 'Straight pipe', 'cylinder-x', [2.2, 0.22, 0.22]],
  ['pipe_vertical', 'Vertical pipe', 'cylinder', [0.24, 2.2, 0.24]],
  ['pipe_elbow', 'Pipe elbow', 'elbow', [1.1, 1.1, 0.22]],
  ['vent_block', 'Vent block', 'vent', [1.6, 0.42, 0.8]],
  ['duct_segment', 'Duct segment', 'box', [2.3, 0.55, 0.55]],
  ['warning_stanchion', 'Warning stanchion', 'stanchion', [0.45, 1.4, 0.45]],
  ['floor_grate', 'Floor grate', 'grate', [2.1, 0.08, 1.3]],
  ['ceiling_lamp', 'Ceiling lamp', 'lamp', [0.55, 0.35, 0.55]],
  ['tool_cart', 'Tool cart', 'cart', [1.5, 1.05, 0.9]],
  ['generator_block', 'Generator block', 'generator', [1.8, 1.35, 1.0]]
];

const outdoor = [
  ['tree_trunk', 'Tree trunk', 'cylinder', [0.35, 2.2, 0.35]],
  ['low_tree', 'Low tree', 'tree', [1.3, 2.2, 1.3]],
  ['tall_tree', 'Tall tree', 'tree', [1.6, 3.6, 1.6]],
  ['boulder', 'Boulder', 'sphere', [1.2, 0.75, 1]],
  ['small_rock', 'Small rock', 'sphere', [0.55, 0.32, 0.48]],
  ['planter_box', 'Planter box', 'box', [1.8, 0.52, 0.72]],
  ['bench', 'Bench', 'bench', [2.2, 0.9, 0.75]],
  ['picnic_table', 'Picnic table', 'table', [2.4, 1.05, 1.4]],
  ['lamp_post', 'Lamp post', 'lamp-post', [0.5, 3.2, 0.5]],
  ['ticket_booth', 'Ticket booth', 'booth', [1.8, 2.25, 1.4]],
  ['kiosk', 'Kiosk', 'booth', [1.4, 2.0, 1.2]],
  ['turnstile', 'Turnstile', 'turnstile', [1.2, 1.15, 1.2]],
  ['queue_rail', 'Queue rail', 'rail', [2.6, 0.85, 0.2]],
  ['ride_gate', 'Ride gate', 'gate', [2.4, 1.35, 0.25]],
  ['track_curve', 'Track curve', 'target-ring', [1.4, 0.12, 1.4]],
  ['track_straight', 'Track straight', 'box', [2.8, 0.12, 0.42]],
  ['canopy', 'Canopy', 'pyramid', [1.8, 0.9, 1.8]],
  ['tent', 'Tent', 'tent', [2.4, 1.45, 2.0]],
  ['banner_pole', 'Banner pole', 'flag', [1.6, 2.2, 0.12]],
  ['trash_bin', 'Trash bin', 'cylinder', [0.48, 0.85, 0.48]]
];

const utility = [
  ['generic_marker', 'Generic marker', 'cone', [0.46, 0.9, 0.46], { defaultCollision: false, supportsTexture: false }],
  ['path_node', 'Path node', 'sphere', [0.35, 0.35, 0.35], { defaultCollision: false, supportsTexture: false }],
  ['waypoint_flag', 'Waypoint flag', 'flag', [1.1, 1.5, 0.1], { defaultCollision: false }],
  ['measuring_post', 'Measuring post', 'box', [0.16, 2.0, 0.16], { defaultCollision: false }],
  ['boundary_post', 'Boundary post', 'cylinder', [0.18, 1.2, 0.18], { defaultCollision: false }],
  ['boundary_rope', 'Boundary rope', 'cylinder-x', [2.4, 0.08, 0.08], { defaultCollision: false }],
  ['trigger_volume_box', 'Trigger volume box', 'box', [1.6, 1.6, 1.6], { defaultCollision: false, supportsTexture: false }],
  ['camera_marker', 'Camera marker', 'camera-marker', [0.9, 0.7, 0.9], { defaultCollision: false, supportsTexture: false }],
  ['light_marker', 'Light marker', 'lamp', [0.55, 0.55, 0.55], { defaultCollision: false, supportsTexture: false }],
  ['sound_marker', 'Sound marker', 'target-ring', [0.95, 0.12, 0.95], { defaultCollision: false, supportsTexture: false }],
  ['note_pin', 'Note pin', 'diamond', [0.45, 0.45, 0.18], { defaultCollision: false, supportsTexture: false }],
  ['area_label_panel', 'Area label panel', 'box', [1.5, 0.85, 0.12], { defaultCollision: false }]
];

const palette = {
  Basic: 0x394448,
  Architecture: 0x4a5252,
  Decoration: 0x68435c,
  'Lab/industrial': 0x4a5144,
  'Outdoor/theme park': 0x31543d,
  'Utility/markers': 0x6b5b32
};

function normalize(list, category) {
  return list.map((entry, index) => {
    const [id, name, kind, dimensions, options = {}] = entry;
    return shape(id, name, category, kind, dimensions, {
      ...options,
      color: options.color ?? palette[category],
      sortOrder: index
    });
  });
}

export const DEFAULT_SHAPES = [
  ...normalize(basic, 'Basic'),
  ...normalize(architecture, 'Architecture'),
  ...normalize(decoration, 'Decoration'),
  ...normalize(industrial, 'Lab/industrial'),
  ...normalize(outdoor, 'Outdoor/theme park'),
  ...normalize(utility, 'Utility/markers')
];
