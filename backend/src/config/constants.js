// Classification thresholds
export const MARGIN_THRESHOLD = 60;
export const POPULARITY_THRESHOLD = 50;

// Combo engine settings
export const MIN_SUPPORT = 0.005;      // 0.5% of transactions — low threshold for sparse data
export const MIN_CONFIDENCE = 0.05;    // 5% confidence — allow weaker pairs through, scoring handles ranking
export const MIN_LIFT = 1.05;          // very slightly correlated — let scoring decide quality
export const MAX_COMBOS = 30;          // show up to 30 combos
export const DEFAULT_COMBO_DISCOUNT = 0.10;

// Price optimizer settings
export const RISK_ITEM_INCREASE = 0.08;
export const HIDDEN_GEM_DISCOUNT = 0.05;
export const DEAD_WEIGHT_INCREASE = 0.15;
export const PEAK_SURGE = 0.10;
export const OFF_PEAK_DISCOUNT = 0.10;
export const MARKET_HEADROOM_FACTOR = 0.70;

// Market benchmark data (~45 common Indian restaurant items)
export const MARKET_BENCHMARKS = {
    'Paneer Tikka': { min: 220, avg: 290, max: 380 },
    'Hara Bhara Kabab': { min: 120, avg: 170, max: 230 },
    'Crispy Corn': { min: 110, avg: 160, max: 220 },
    'Veg Spring Rolls': { min: 100, avg: 150, max: 200 },
    'Aloo Tikki Chaat': { min: 80, avg: 130, max: 180 },
    'Paneer 65': { min: 180, avg: 250, max: 320 },
    'Dahi Puri': { min: 80, avg: 120, max: 160 },
    'Samosa (2 pcs)': { min: 40, avg: 65, max: 90 },
    'Dal Makhani': { min: 150, avg: 200, max: 280 },
    'Veg Biryani': { min: 200, avg: 270, max: 350 },
    'Paneer Butter Masala': { min: 230, avg: 310, max: 400 },
    'Palak Paneer': { min: 200, avg: 270, max: 340 },
    'Shahi Paneer': { min: 220, avg: 290, max: 370 },
    'Kadai Paneer': { min: 210, avg: 280, max: 360 },
    'Chana Masala': { min: 150, avg: 210, max: 280 },
    'Matar Paneer': { min: 190, avg: 260, max: 340 },
    'Mixed Veg Curry': { min: 170, avg: 230, max: 300 },
    'Baingan Bharta': { min: 150, avg: 210, max: 270 },
    'Rajma Masala': { min: 140, avg: 200, max: 260 },
    'Paneer Lababdar': { min: 230, avg: 300, max: 380 },
    'Dal Tadka': { min: 120, avg: 170, max: 230 },
    'Veg Pulao': { min: 140, avg: 190, max: 250 },
    'Jeera Rice': { min: 80, avg: 130, max: 180 },
    'Paneer Fried Rice': { min: 170, avg: 230, max: 300 },
    'Steamed Rice': { min: 50, avg: 85, max: 120 },
    'Garlic Naan': { min: 40, avg: 65, max: 90 },
    'Butter Roti': { min: 20, avg: 35, max: 50 },
    'Laccha Paratha': { min: 35, avg: 60, max: 85 },
    'Missi Roti': { min: 30, avg: 50, max: 70 },
    'Stuffed Aloo Paratha': { min: 80, avg: 130, max: 180 },
    'Plain Kulcha': { min: 30, avg: 55, max: 80 },
    'Gulab Jamun': { min: 60, avg: 85, max: 120 },
    'Rasmalai (2 pcs)': { min: 90, avg: 130, max: 170 },
    'Gajar Halwa': { min: 70, avg: 110, max: 150 },
    'Kheer': { min: 60, avg: 95, max: 130 },
    'Rasgulla (2 pcs)': { min: 60, avg: 95, max: 130 },
    'Mango Kulfi': { min: 80, avg: 120, max: 160 },
    'Pepsi 250ml': { min: 35, avg: 50, max: 70 },
    'Masala Chai': { min: 20, avg: 35, max: 50 },
    'Mango Lassi': { min: 60, avg: 100, max: 140 },
    'Sweet Lassi': { min: 50, avg: 80, max: 110 },
    'Jaljeera': { min: 30, avg: 55, max: 80 },
    'Cold Coffee': { min: 80, avg: 120, max: 160 },
    'Fresh Lime Soda': { min: 40, avg: 65, max: 90 }
};
