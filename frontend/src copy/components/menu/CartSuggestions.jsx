import { useMemo } from 'react';
import { Sparkles, Plus } from 'lucide-react';

// ── Food → Beverage pairing rules ──────────────────────────────────────────
// Each rule: { match, beverages[], reason }
// match: fn(cartItems) → bool — checks what's in the cart by item name or category
// beverages: list of item_name strings to look for in the menu
// reason: why this beverage is suggested (shown to the customer)

const PAIRING_RULES = [
    // ─── Spicy curries → cooling drinks ────────────────────────────────────
    {
        id: 'spicy_curry_lassi',
        match: (items) => items.some(i =>
            /butter masala|kadai|tikka masala|chilli|65|spicy|masala|lababdar/i.test(i.item_name)
        ),
        beverages: ['Sweet Lassi', 'Mango Lassi'],
        reason: 'Pairs perfectly with spicy food — cools down the heat!',
    },
    // ─── Biryani / pulao → raita or jaljeera ───────────────────────────────
    {
        id: 'biryani_raita',
        match: (items) => items.some(i =>
            /biryani|pulao|fried rice/i.test(i.item_name)
        ),
        beverages: ['Jaljeera', 'Sweet Lassi', 'Mango Lassi'],
        reason: 'A refreshing drink alongside rice dishes!',
    },
    // ─── Dal + roti / paratha → chai ───────────────────────────────────────
    {
        id: 'dal_roti_chai',
        match: (items) => {
            const names = items.map(i => i.item_name.toLowerCase());
            const hasDal = names.some(n => /dal|rajma|chana|chole/i.test(n));
            const hasBread = names.some(n => /roti|naan|paratha|kulcha/i.test(n));
            return hasDal && hasBread;
        },
        beverages: ['Masala Chai'],
        reason: 'Complete your meal with a hot Masala Chai!',
    },
    // ─── Starters / snacks → fresh lime soda ───────────────────────────────
    {
        id: 'starter_soda',
        match: (items) => items.some(i =>
            /kabab|tikka|samosa|pakora|65|dahi puri|hara bhara/i.test(i.item_name)
        ),
        beverages: ['Fresh Lime Soda', 'Jaljeera'],
        reason: 'A fizzy drink goes great with starters!',
    },
    // ─── Heavy main course → digestive drink ───────────────────────────────
    {
        id: 'main_course_drink',
        match: (items) => items.some(i =>
            /paneer|palak|mushroom|aloo|mix veg|shahi/i.test(i.item_name)
        ),
        beverages: ['Jaljeera', 'Fresh Lime Soda', 'Masala Chai'],
        reason: 'A great companion for your main course!',
    },
    // ─── Bread-only orders → suggest a curry pairing drink ─────────────────
    {
        id: 'bread_only_drink',
        match: (items) => {
            const allBread = items.every(i =>
                /roti|naan|paratha|kulcha/i.test(i.item_name)
            );
            return allBread && items.length > 0;
        },
        beverages: ['Masala Chai', 'Sweet Lassi'],
        reason: 'Add a drink to go with your bread!',
    },
    // ─── Generic fallback: any food → suggest popular beverages ────────────
    {
        id: 'generic_beverage',
        match: (items) => items.length > 0,
        beverages: ['Masala Chai', 'Sweet Lassi', 'Mango Lassi', 'Fresh Lime Soda', 'Jaljeera'],
        reason: 'Complete your meal with a refreshing drink!',
    },
];

// ── Dessert suggestion rules ───────────────────────────────────────────────
const DESSERT_RULES = [
    {
        id: 'large_order_dessert',
        match: (items) => {
            const totalQty = items.reduce((s, i) => s + i.quantity, 0);
            return totalQty >= 3;
        },
        desserts: ['Gulab Jamun', 'Kheer', 'Gajar Halwa', 'Rasgulla 2 pcs', 'Rasmalai 2 pcs'],
        reason: 'End your meal on a sweet note!',
    },
];

// ── Bread suggestion rules ─────────────────────────────────────────────────
const BREAD_RULES = [
    {
        id: 'curry_needs_bread',
        match: (items) => {
            const hasCurry = items.some(i =>
                /masala|paneer|dal|palak|kadai|mushroom|rajma|chana|shahi|aloo|mix veg/i.test(i.item_name)
            );
            const hasBread = items.some(i =>
                /roti|naan|paratha|kulcha|rice|biryani|pulao/i.test(i.item_name)
            );
            return hasCurry && !hasBread;
        },
        breads: ['Garlic Naan', 'Butter Roti', 'Laccha Paratha'],
        reason: 'Best enjoyed with bread or rice!',
    },
];

/**
 * CartSuggestions — smart, context-aware suggestions based on what's in the cart.
 * Checks for missing beverages, breads with curries, and desserts for large orders.
 */
export default function CartSuggestions({ cart, menuItems, onAddItem }) {
    const suggestions = useMemo(() => {
        if (!cart.length || !menuItems.length) return [];

        const cartItems = cart.map(c => ({
            item_name: c.item.item_name,
            category: c.item.category || '',
            quantity: c.quantity,
            sku_id: c.item.sku_id,
        }));
        const cartNames = new Set(cartItems.map(i => i.item_name.toLowerCase()));
        const cartCategories = new Set(cartItems.map(i => (i.category || '').toLowerCase()));

        // Build a lookup for menu items
        const menuByName = {};
        for (const m of menuItems) {
            menuByName[m.item_name.toLowerCase()] = m;
        }

        const result = [];
        const addedNames = new Set();

        // ── Check beverages ────────────────────────────────────────────────
        const hasBeverage = cartItems.some(i =>
            /beverage|drink|lassi|chai|soda|jaljeera|juice|coffee|tea/i.test(i.category)
            || /lassi|chai|soda|jaljeera|juice|coffee|tea|lemonade|lime/i.test(i.item_name)
        );

        if (!hasBeverage) {
            for (const rule of PAIRING_RULES) {
                if (!rule.match(cartItems)) continue;
                for (const bevName of rule.beverages) {
                    const key = bevName.toLowerCase();
                    if (cartNames.has(key) || addedNames.has(key)) continue;
                    const menuItem = menuByName[key];
                    if (!menuItem) continue;
                    addedNames.add(key);
                    result.push({
                        type: 'beverage',
                        emoji: '🥤',
                        item: menuItem,
                        reason: rule.reason,
                    });
                    if (result.filter(r => r.type === 'beverage').length >= 2) break;
                }
                if (result.filter(r => r.type === 'beverage').length >= 2) break;
            }
        }

        // ── Check breads ───────────────────────────────────────────────────
        for (const rule of BREAD_RULES) {
            if (!rule.match(cartItems)) continue;
            for (const breadName of rule.breads) {
                const key = breadName.toLowerCase();
                if (cartNames.has(key) || addedNames.has(key)) continue;
                const menuItem = menuByName[key];
                if (!menuItem) continue;
                addedNames.add(key);
                result.push({
                    type: 'bread',
                    emoji: '🍞',
                    item: menuItem,
                    reason: rule.reason,
                });
                if (result.filter(r => r.type === 'bread').length >= 1) break;
            }
            break; // one bread rule is enough
        }

        // ── Check desserts ─────────────────────────────────────────────────
        const hasDessert = cartItems.some(i =>
            /dessert|sweet|halwa|gulab|kheer|rasmalai|rasgulla|ice cream/i.test(i.category)
            || /gulab|kheer|rasmalai|rasgulla|halwa|ice cream|jalebi/i.test(i.item_name)
        );

        if (!hasDessert) {
            for (const rule of DESSERT_RULES) {
                if (!rule.match(cartItems)) continue;
                for (const dessertName of rule.desserts) {
                    const key = dessertName.toLowerCase();
                    if (cartNames.has(key) || addedNames.has(key)) continue;
                    const menuItem = menuByName[key];
                    if (!menuItem) continue;
                    addedNames.add(key);
                    result.push({
                        type: 'dessert',
                        emoji: '🍮',
                        item: menuItem,
                        reason: rule.reason,
                    });
                    if (result.filter(r => r.type === 'dessert').length >= 1) break;
                }
                break;
            }
        }

        return result.slice(0, 3); // max 3 suggestions
    }, [cart, menuItems]);

    if (!suggestions.length) return null;

    return (
        <div style={{
            marginBottom: '0.75rem',
            paddingBottom: '0.75rem',
            borderBottom: '1px solid var(--border)',
        }}>
            <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                marginBottom: '0.6rem',
            }}>
                <Sparkles size={13} color="#E8972C" />
                <span style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    color: '#E8972C',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                }}>
                    Suggested for you
                </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {suggestions.map((s, i) => (
                    <div key={i} style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '8px 10px',
                        background: 'rgba(232,151,44,0.06)',
                        border: '1px solid rgba(232,151,44,0.15)',
                        borderRadius: 'var(--radius-md)',
                        transition: 'all 0.2s',
                    }}>
                        <span style={{ fontSize: '18px', flexShrink: 0 }}>{s.emoji}</span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{
                                fontSize: '12px',
                                fontWeight: 600,
                                color: 'var(--text-primary)',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                            }}>
                                {s.item.item_name}
                                <span style={{
                                    fontWeight: 400,
                                    color: '#E8972C',
                                    marginLeft: '6px',
                                }}>
                                    ₹{s.item.price}
                                </span>
                            </div>
                            <div style={{
                                fontSize: '10px',
                                color: 'var(--text-muted)',
                                marginTop: '1px',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                            }}>
                                {s.reason}
                            </div>
                        </div>
                        <button
                            onClick={() => onAddItem(s.item)}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '3px',
                                padding: '4px 10px',
                                background: 'rgba(232,151,44,0.15)',
                                border: '1px solid rgba(232,151,44,0.35)',
                                borderRadius: 'var(--radius-sm)',
                                color: '#FFB84D',
                                fontSize: '11px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                flexShrink: 0,
                                transition: 'all 0.2s',
                            }}
                            onMouseOver={(e) => {
                                e.currentTarget.style.background = 'rgba(232,151,44,0.3)';
                                e.currentTarget.style.color = '#fff';
                            }}
                            onMouseOut={(e) => {
                                e.currentTarget.style.background = 'rgba(232,151,44,0.15)';
                                e.currentTarget.style.color = '#FFB84D';
                            }}
                        >
                            <Plus size={11} /> Add
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
}
