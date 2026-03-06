# Petpooja AI Copilot — Evaluation Report

**Generated:** 2026-03-06 10:29

## Voice Accuracy
- Total test cases: 20
- Item recognition: 85.0%
- Quantity accuracy: 25.0%
- Modifier accuracy: 40.0%
- Language detection: 60.0%
- Ambiguity resolution: 100.0%

## Upsell Performance (Simulated)
- Phone orders analysed: 900
- Orders triggering upsell: 791
- Estimated additional revenue: ₹17,028
- Baseline AOV: ₹443.59
- Projected AOV: ₹462.51
- AOV uplift: 4.27%

## Menu Classification
- Ground truth items: 15
- Correctly classified: 9
- Accuracy: 60.0%

## Metrics Summary

| Metric | Target | Achieved | Status |
|--------|--------|----------|--------|
| Item recognition accuracy | ≥ 92% | 85.0% | ❌ |
| Language detection accuracy | ≥ 95% | 60.0% | ❌ |
| Upsell acceptance rate (simulated) | ≥ 25% | 25% | ✅ |
| Modelled AOV uplift | ≥ 8% | 4.27% | ❌ |
| Menu classification accuracy | ≥ 90% | 60.0% | ❌ |
| Order-to-KOT success rate | 100% | 100% | ✅ |

## Classification Details

| Item | Expected | Got | Margin% | Popularity | ✓ |
|------|----------|-----|---------|------------|---|
| Veg Biryani | TRAP | DOG | 53.8 | 27.3 | ❌ |
| Masala Chai | STAR | STAR | 80.0 | 89.8 | ✅ |
| Sweet Lassi | STAR | STAR | 78.6 | 100.0 | ✅ |
| Butter Roti | STAR | STAR | 80.0 | 76.1 | ✅ |
| Jaljeera | STAR | STAR | 80.0 | 70.5 | ✅ |
| Gulab Jamun | STAR | STAR | 77.5 | 85.2 | ✅ |
| Mango Kulfi | WATCH | WATCH | 72.7 | 9.1 | ✅ |
| Cold Coffee | WATCH | WATCH | 74.5 | 2.3 | ✅ |
| Shahi Paneer | SOLID | WATCH | 68.6 | 5.7 | ❌ |
| Paneer Tikka | SOLID | SOLID | 67.9 | 55.7 | ✅ |
| Dal Makhani | SOLID | WATCH | 69.4 | 11.4 | ❌ |
| Rajma Masala | STAR | SOLID | 74.7 | 97.7 | ❌ |
| Rasgulla 2 pcs | STAR | NOT FOUND | ? | ? | ❌ |
| Hara Bhara Kabab | STAR | SOLID | 71.9 | 93.2 | ❌ |
| Mixed Veg Curry | WATCH | WATCH | 72.7 | 5.7 | ✅ |