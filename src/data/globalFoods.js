// Non-vegetarian foods (eggs, poultry, fish, seafood, meat) and common global dishes.
// Values per listed serving: kcal, protein (p), carbs (c), fat (f), fibre (fb) in grams.
// Sources: USDA FoodData Central / IFCT 2017 approximations for typical cooked portions.
// nv = true marks non-vegetarian items; vegetarian users never see them.
const F = (id, name, emoji, serving, kcal, p, c, f, fb, cat, tags = [], nv = true) => ({
  id, name, emoji, serving, kcal, p, c, f, fb, cat, tags, ...(nv ? { nv: true } : {}),
});
const V = (id, name, emoji, serving, kcal, p, c, f, fb, cat, tags = []) => F(id, name, emoji, serving, kcal, p, c, f, fb, cat, tags, false);

export const NONVEG_FOODS = [
  // ---- Eggs
  F('egg_boiled', 'Boiled egg', '🥚', '1 large (50 g)', 78, 6.3, 0.6, 5.3, 0, 'Eggs'),
  F('egg_white_2', 'Egg whites (boiled)', '🥚', '2 whites', 34, 7.2, 0.5, 0.1, 0, 'Eggs'),
  F('egg_omelette', 'Masala omelette (2 eggs)', '🍳', '2 eggs + veg, 1 tsp oil', 210, 13, 4, 15.5, 1, 'Eggs'),
  F('egg_white_omelette', 'Egg-white omelette (veg)', '🍳', '4 whites + veg', 110, 15, 5, 3, 1.5, 'Eggs'),
  F('egg_bhurji', 'Egg bhurji', '🍳', '2 eggs (150 g)', 230, 14, 5, 17, 1, 'Eggs'),
  F('egg_curry', 'Egg curry', '🍛', '2 eggs + gravy (200 g)', 290, 15, 9, 21, 2, 'Eggs'),
  F('egg_roll', 'Egg roll (atta)', '🌯', '1 roll (160 g)', 340, 15, 34, 16, 3, 'Eggs'),
  F('egg_sandwich', 'Egg sandwich (whole-wheat)', '🥪', '1 sandwich', 290, 15, 28, 13, 4, 'Eggs'),
  F('egg_fried', 'Fried egg', '🍳', '1 egg', 95, 6.3, 0.4, 7.4, 0, 'Eggs', ['oily']),
  F('scrambled_eggs', 'Scrambled eggs (milk)', '🍳', '2 eggs', 200, 13.5, 2.5, 15, 0, 'Eggs'),

  // ---- Chicken & poultry
  F('chicken_breast', 'Grilled chicken breast', '🍗', '100 g cooked', 165, 31, 0, 3.6, 0, 'Chicken'),
  F('chicken_tikka', 'Chicken tikka (tandoori)', '🍢', '6 pcs (150 g)', 250, 36, 5, 9, 1, 'Chicken'),
  F('tandoori_chicken', 'Tandoori chicken', '🍗', '2 pcs leg (200 g)', 330, 40, 6, 16, 1, 'Chicken'),
  F('chicken_curry', 'Home-style chicken curry', '🍛', '1 bowl (200 g)', 290, 27, 8, 17, 2, 'Chicken'),
  F('butter_chicken', 'Butter chicken', '🍛', '1 bowl (200 g)', 440, 28, 12, 31, 2, 'Chicken', ['creamy', 'butter']),
  F('chicken_biryani', 'Chicken biryani', '🍛', '1 plate (300 g)', 520, 26, 62, 18, 3, 'Chicken'),
  F('chicken_keema', 'Chicken keema', '🍲', '1 bowl (150 g)', 260, 25, 6, 15, 2, 'Chicken'),
  F('chicken_soup', 'Chicken clear soup', '🍵', '1 bowl (250 ml)', 90, 11, 5, 3, 1, 'Chicken'),
  F('chicken_salad', 'Grilled chicken salad', '🥗', '1 bowl (250 g)', 260, 30, 10, 11, 4, 'Chicken'),
  F('chicken_wrap', 'Chicken wrap (atta)', '🌯', '1 wrap (200 g)', 380, 27, 36, 14, 4, 'Chicken'),
  F('chicken_fried_rice', 'Chicken fried rice', '🍚', '1 plate (300 g)', 520, 22, 66, 18, 3, 'Chicken', ['oily']),
  F('chicken_momos', 'Steamed chicken momos', '🥟', '6 pcs', 280, 17, 34, 8, 2, 'Chicken'),
  F('fried_chicken', 'Fried chicken', '🍗', '2 pcs (200 g)', 490, 36, 16, 31, 1, 'Chicken', ['fried']),
  F('chicken_65', 'Chicken 65', '🍗', '1 plate (150 g)', 390, 26, 14, 26, 1, 'Chicken', ['fried']),
  F('chicken_shawarma', 'Chicken shawarma', '🌯', '1 roll', 460, 28, 40, 20, 3, 'Chicken'),
  F('chicken_burger', 'Chicken burger', '🍔', '1 burger', 450, 25, 42, 20, 2, 'Chicken'),
  F('methi_chicken', 'Methi chicken', '🌿', '150 g', 250, 24, 6, 14, 2, 'Chicken'),

  // ---- Fish & seafood
  F('fish_curry', 'Fish curry (Bengali/Odia style)', '🐟', '1 piece + gravy (200 g)', 260, 24, 7, 15, 1.5, 'Fish'),
  F('machha_besara', 'Machha besara (mustard fish)', '🐟', '1 piece + gravy (180 g)', 250, 23, 6, 15, 2, 'Fish'),
  F('fish_fry', 'Fish fry (tawa)', '🐟', '2 pcs (150 g)', 290, 28, 6, 17, 0.5, 'Fish', ['oily']),
  F('grilled_fish', 'Grilled fish (rohu/basa)', '🐟', '150 g', 190, 32, 0, 6.5, 0, 'Fish'),
  F('salmon', 'Grilled salmon', '🍣', '120 g', 250, 27, 0, 15, 0, 'Fish'),
  F('tuna_can', 'Tuna in water', '🐟', '1 can (100 g)', 116, 26, 0, 1, 0, 'Fish'),
  F('prawn_curry', 'Prawn curry', '🦐', '1 bowl (200 g)', 240, 24, 8, 12, 1.5, 'Fish'),
  F('prawn_fry', 'Prawn fry', '🦐', '150 g', 260, 26, 6, 15, 1, 'Fish', ['oily']),
  F('crab_curry', 'Crab curry', '🦀', '1 bowl (200 g)', 220, 22, 7, 11, 1, 'Fish'),
  F('fish_biryani', 'Fish biryani', '🍛', '1 plate (300 g)', 490, 25, 60, 16, 3, 'Fish'),
  F('sushi_salmon', 'Salmon sushi', '🍣', '6 pcs', 300, 13, 42, 8, 1, 'Fish'),
  F('dry_fish', 'Dry fish (sukhua) curry', '🐟', '1 bowl (100 g)', 210, 26, 6, 9, 1, 'Fish'),

  // ---- Mutton & red meat
  F('mutton_curry', 'Mutton curry', '🍖', '1 bowl (200 g)', 380, 28, 7, 26, 1.5, 'Meat'),
  F('mutton_biryani', 'Mutton biryani', '🍛', '1 plate (300 g)', 590, 27, 60, 26, 3, 'Meat'),
  F('mutton_keema', 'Mutton keema', '🍲', '1 bowl (150 g)', 330, 24, 6, 23, 2, 'Meat'),
  F('seekh_kebab', 'Seekh kebab', '🍢', '2 pcs (100 g)', 250, 18, 4, 18, 1, 'Meat'),
  F('rogan_josh', 'Rogan josh', '🍖', '1 bowl (200 g)', 420, 28, 8, 30, 1.5, 'Meat', ['oily']),
  F('beef_steak', 'Beef steak (lean)', '🥩', '150 g cooked', 320, 42, 0, 16, 0, 'Meat'),
  F('pork_chop', 'Pork chop (grilled)', '🥩', '150 g cooked', 330, 40, 0, 18, 0, 'Meat'),
  F('ham_slice', 'Ham', '🥓', '2 slices (50 g)', 70, 9, 1, 3.5, 0, 'Meat'),
  F('bacon', 'Bacon', '🥓', '3 slices (30 g)', 160, 11, 0.4, 12.5, 0, 'Meat', ['oily']),
  F('sausage', 'Chicken sausage', '🌭', '2 pcs (80 g)', 180, 12, 4, 13, 0, 'Meat'),
];

// Common global dishes (vegetarian) so the bundled list covers more than Indian food.
export const GLOBAL_VEG_FOODS = [
  V('oatmeal_berries', 'Oatmeal with berries', '🥣', '1 bowl (250 g)', 290, 10, 50, 6, 7, 'Global'),
  V('greek_salad', 'Greek salad with feta', '🥗', '1 bowl (250 g)', 240, 8, 12, 18, 4, 'Global'),
  V('hummus_pita', 'Hummus with pita', '🫓', '4 tbsp + 1 pita', 330, 11, 44, 12, 7, 'Global'),
  V('falafel_wrap', 'Falafel wrap', '🌯', '1 wrap', 470, 15, 56, 21, 9, 'Global', ['fried']),
  V('margherita', 'Margherita pizza', '🍕', '2 slices', 500, 21, 60, 19, 3, 'Global'),
  V('veg_burrito', 'Bean & rice burrito', '🌯', '1 burrito', 520, 18, 78, 14, 11, 'Global'),
  V('avocado_toast', 'Avocado toast', '🥑', '2 slices', 330, 9, 34, 18, 9, 'Global'),
  V('pancakes', 'Pancakes with syrup', '🥞', '3 pcs', 450, 9, 72, 13, 2, 'Global', ['sugary']),
  V('veg_sushi', 'Vegetable sushi rolls', '🍣', '6 pcs', 230, 5, 46, 3, 3, 'Global'),
  V('mac_cheese', 'Mac and cheese', '🧀', '1 bowl (250 g)', 470, 18, 50, 22, 2, 'Global', ['creamy']),
  V('tofu_buddha_bowl', 'Tofu Buddha bowl', '🥙', '1 bowl (350 g)', 480, 24, 54, 18, 11, 'Global'),
  V('lentil_soup', 'Lentil soup', '🍲', '1 bowl (300 ml)', 220, 13, 33, 4, 9, 'Global'),
  V('fruit_smoothie', 'Fruit & yogurt smoothie', '🥤', '300 ml', 210, 8, 38, 3, 4, 'Global'),
  V('granola_yogurt', 'Granola with yogurt', '🥣', '1 bowl', 330, 13, 45, 11, 4, 'Global'),
  V('paneer_wrap', 'Paneer tikka wrap', '🌯', '1 wrap', 420, 20, 40, 20, 4, 'Global'),
];

// Non-veg versions of the plan's veg swaps (the nutritionist's original dishes).
export const NONVEG_SWAPS = {
  rajma: 'chicken_curry',
  paneer_chilla: 'egg_white_omelette',
  tofu_bhurji: 'egg_bhurji',
  soya_chunks_curry: 'egg_curry',
  methi_paneer: 'methi_chicken',
  paneer_roll: 'egg_roll',
  paneer_30: 'egg_boiled',
};
