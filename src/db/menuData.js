// Published menus — café from the final printed menu (BB-menu-final.pdf), salon from Blush_Salon_Menu-New2.pdf.
// The two menus are versioned SEPARATELY: bump MENU_VERSION to refresh the café menu, SALON_MENU_VERSION to refresh the salon menu.
// On next start only the menu whose version changed is replaced (items an admin switched off stay off); the other is left exactly as stored.
const MENU_VERSION = '2026-12-final-menus';          // café — unchanged
const SALON_MENU_VERSION = '2026-12-salon-new2-verbatim';      // salon — Blush_Salon_Menu-New2.pdf

// helper: rows = [name, price, description?]
const mk = (area, cat, sub, rows) => rows.map(([name, price, description = '']) => ({ name, cat, sub, price, description, on: true, area }));
const cafe = (cat, sub, rows) => mk('cafe', cat, sub, rows);
const salon = (cat, sub, rows) => mk('salon', cat, sub, rows);

const CAFE_MENU = [
  // ---- Mocktails & tea ----
  ...cafe('mocktails', 'Mocktails', [
    ['Green Apple Mojito', 230, 'Apple syrup, mint syrup, lemon chunks, lime juice and soda.'],
    ['Mint Mojito', 220, 'Mint syrup, sugar syrup, lemon chunks, lime juice, fresh mint and soda.'],
    ['Pina Colada', 249, 'Coconut syrup, coconut cream, pineapple juice and fresh pineapple.'],
    ['Dey & Dey', 220, 'Apple juice, cucumber syrup, fresh cucumber, triple sec topped cranberry.'],
    ['Watermelon Mojito', 220, 'Watermelon syrup, mint syrup, lime juice, lemon chunks and soda.'],
    ['Our Lady in Red', 220, 'Watermelon syrup, strawberry syrup, lime juice on top of tonic water.'],
    ['Orange Coffee Affair', 230, 'Orange juice, sugar syrup, lime juice and espresso.'],
    ['Ginger Ale Mojito', 220, 'Ginger syrup, lime juice, lemon chunks, mint syrup, fresh mint, topped with ginger water.'],
    ['Hot Guava Chill', 249, 'Guava juice, lime juice, Tabasco and pink salt.'],
    ['Sun Downer', 249, 'Pineapple and orange juice, passion fruit syrup, lime juice top of Red Bull.'],
    ['Cool on the Beach', 220, 'Pineapple and orange juice, passion fruit syrup, lime juice top of cranberry juice.'],
    ['Deep Blue Love', 249, 'Pineapple juice, triple sec, blue curacao, lime juice, ice top of soda.'],
    ['Kafira Love', 249, 'Orange and pineapple juice, passion fruit, lime, cranberry juice and litchi crush.'],
    ['Blueberry Mojito', 230, 'Blueberry syrup, mint syrup, lime juice, lemon chunks, ice top of soda.'],
    ['Green Kiwi', 299, 'Kiwi crush, mint syrup, lime juice, ice top of Red Bull.'],
  ]),
  ...cafe('mocktails', 'Tea & Infusions', [['Hot Tea', 70], ['Lemon Ice Tea', 199], ['Peach Ice Tea', 199], ['Hibiscus Ice Tea', 199]]),

  // ---- Coffee & shakes ----
  ...cafe('coffee', 'Espresso Brewed', [
    ['Espresso (Hot/Iced)', 110], ['Americano (Hot/Iced)', 175], ['Affogato', 220], ['Cappuccino (Hot/Iced)', 200],
    ['Dark Mocha Latte (Hot/Iced)', 230], ['Latte (Hot/Iced)', 200], ['Hot Chocolate', 220], ['Vietnamese Iced Coffee', 230],
    ['Café Bombon (Iced)', 220], ['Tiramisu Cream Iced Latte', 399],
  ]),
  ...cafe('coffee', 'Frozen Shot', [
    ['Classic Cold Coffee', 200], ['Hazelnut Frappe', 220], ['Vanilla Frappe', 220], ['Caramel Frappe', 220], ['Irish Frappe', 220], ['Oreo Frappe', 299],
  ]),
  ...cafe('coffee', 'From Tonic and Fizz', [
    ['Espresso Tonic', 200], ['Cold Brew Tonic', 220], ['Espresso Ginger Ale', 220], ['Cold Brew Ginger Ale', 239],
    ['Cranberry Tonic Espresso', 239], ['Espresso Red Bull', 299], ['Cold Brew Red Bull', 299], ['Cold Brew', 299],
  ]),
  ...cafe('coffee', 'Freak Shakes', [['Oreo Shake', 239], ['Crunchy KitKat', 249], ['Nutella Shake', 249], ['Biscoff Shake', 259]]),
  ...cafe('coffee', 'Smoothie', [['Mix Berry', 279], ['Mango and Pineapple', 279], ['Kiwi Banana Honey', 289]]),
  ...cafe('coffee', 'Extra Syrups', [['Vanilla', 50], ['Caramel', 50], ['Hazelnut', 50], ['Irish', 50]]),

  // ---- Food ----
  ...cafe('food', 'Soup', [
    ['Cream of Mushroom Truffle', 375, 'Velvety cream of mushrooms infused with the rich aroma of truffle, creating a smooth, earthy and indulgent soup.'],
    ['Tom Kha Gai', 345, 'A Thai soup with bold tangy flavour from lemon grass, lime and rich broth with coconut milk.'],
    ['Mexican Chilli Bean Soup', 340, 'A hearty Mexican style soup with tender beans, vibrant vegetables, tomatoes and spicy chilli, infused with bold Mexican spices.'],
  ]),
  ...cafe('food', 'The Greens Affair', [
    ['Indian Table Salad', 445, 'Paneer tossed in olive oil with exotic vegetables, parmesan and cream.'],
    ['Caesar Salad', 325, 'Lettuce, cucumber, tomatoes, cherry tomatoes, bread croutons with dressing and cream.'],
    ['Healthy Greek Salad', 305, 'Lettuce, cucumber, tomatoes, black olives, cilantro dressing and feta cheese.'],
    ['Falafel Salad', 335, 'Fresh falafel bullets, crisp veggies, olives, jalapenos, olive oil, hummus and labneh.'],
  ]),
  ...cafe('food', 'House Specialty', [
    ['Avocado Papdi Chaat', 415, 'Avocado mixed with sweet and spicy chutney to get the Indian touch. Served with papdi.'],
    ['Paneer Parmigiana', 395, 'Crispy golden paneer cutlets topped with rich tomato sauce, melted mozzarella and parmesan cheese, finished with fresh herbs.'],
    ['Keto Wrap', 370, 'Avocado, cucumber, tomatoes, paneer and jalapenos on a bed of spicy cream cheese wrapped in lettuce.'],
    ['Wok Tossed Lotus Stem', 375, 'Crispy lotus stem wok tossed with in house sauce, offering a delightful crunch in every bite.'],
  ]),
  ...cafe('food', 'Between the Breads', [
    ['Tomato Basil Focaccia Sandwich', 269], ['Chilly Cheese Focaccia Sandwich', 299], ['Ava Hummus Sandwich', 289], ['Pesto Basil Bagel', 259],
    ['Cream Cheese Bagel', 299], ['Bagel Sandwich', 360], ['Guacamole Sandwich', 550], ['Croissant Sandwich', 400],
  ]),
  ...cafe('food', 'Crumb and Crunch', [
    ['Mushroom Madness', 499], ['Smoky Cottage Cheese', 345], ['Guac on Toast', 445], ['Avocado Veggie Crunchwich', 470], ['Avocado Hummus Toast', 370],
  ]),
  ...cafe('food', 'Quick Bites', [
    ['Classic Fries', 210], ['Peri-Peri Fries', 240], ['Loaded Fries', 300], ['Nashville Fries', 359], ['Zucchini Fries', 390],
    ['Truffle Parmesan Fries', 379], ['Potato Wedges', 259], ['Peri-Peri Wedges', 279], ['Zesty Ignacio Chips', 370],
  ]),

  // ---- Pasta & bowls ----
  ...cafe('bowls', 'Bella Pasta', [['Creamy Pesto', 440], ['Alfredo', 400], ['Alla Rosa', 420], ['Aglio e Olio', 370], ['Arrabbiata', 380]]),
  ...cafe('bowls', 'Comfort Bowls', [
    ['Mexican Rice with Cheese Curry', 375],
    ['Burnt Garlic Rice with Cheese Curry', 415],
    ['Mexican Bowl', 460, 'Mexican herbs rice served with in-house nachos, salsa, cheese sauce, guacamole and sour cream.'],
    ['Sri Lankan Curry with Jasmine Rice', 495, 'Aromatic curry with coconut milk, spices and tender cottage cheese.'],
    ['Thai Curry with Garlic Butter Rice', 515, 'Exotic veggies simmered in authentic and creamy Thai curry, served with garlic butter rice.'],
    ['Hibachi Fried Rice with Thai Basil Paneer', 495, 'Flavour-packed hibachi fried rice, sautéed with veggies and savoury blend of sauces, for a perfectly smoky, savoury bite.'],
  ]),

  // ---- Pizza ----
  ...cafe('pizza', 'Garlic Delight', [
    ['Classic Cheese Garlic Bread', 259], ['Chilli Cheese Garlic Bread', 279], ['Stuffed Garlic Bread', 329], ['Pesto Mushroom Garlic Bread', 349],
  ]),
  ...cafe('pizza', 'Pizza Cult', [
    ['Margherita Pizza', 495, 'Classic pizza topped with rich tomato sauce, fresh mozzarella and fragrant basil on a crisp, golden crust.'],
    ['Moroccan Paneer Pizza', 575, 'Onion, yellow capsicum, red paprika, Moroccan sauce, paneer, mozzarella cheese.'],
    ['Americano Party Pizza', 525, 'Sweetcorn, capsicum, tomato and mozzarella cheese.'],
    ['Farm Fresh Pizza', 545, 'Onion, capsicum, tomatoes, sweet corn, paprika and mozzarella cheese.'],
    ['Tandoori Paneer Pizza', 595, 'Marinated tandoori paneer, onion, capsicum, mozzarella cheese.'],
    ['Cecilia Pizza', 625, 'Sautéed mushroom, onion, garlic, mozzarella cheese.'],
    ['Peri-Peri Pizza', 595, 'Onion, capsicum, bell pepper, peri-peri sauce, paneer.'],
    ['Garlic Cottage Fusion', 625, 'Garlic butter, basil, cottage cheese, fresh mozzarella cheese.'],
    ['Chilli Cheese', 555, 'Olives, jalapenos, fresh mozzarella.'],
    ['Garden Goddess', 625, 'Pesto sauce, mushroom, peri-peri, olives, zucchini, fresh mozzarella.'],
  ]),

  // ---- Hummus ----
  ...cafe('hummus', 'Hummus Heaven', [
    ['Pita Pocket', 359],
    ['Hummus with Lavash', 450, 'Chickpea, vegetables, lavash.'],
    ['Falafel Platter for Two', 699, '4 falafel bullets, salad, hummus, labneh, pita bread and tahini.'],
    ['Falafel Platter for Four', 799, '8 falafel bullets, salad, hummus, labneh, pita bread and tahini.'],
  ]),
  ...cafe('hummus', 'Extras', [['Pita Bread', 60], ['Garlic Pita', 80], ['Bullets (6 Pieces)', 150], ['Hummus', 200], ['Labneh', 170], ['Papdi', 30]]),
];

const SALON_MENU = [
  // Transcribed word-for-word (names, spelling, prices, order) from Blush_Salon_Menu-New2.pdf.
  // ---- Hair ----
  ...salon('hair', 'Cutting & Styling', [
    ['Hair Wash', 300], ['Flicks', 300], ['Hair Wash + Straight Blow Dry', 500], ['Baby Hair Cut', 500], ['Hair Cut', 600],
    ['Deep Conditioning', 800], ['Tong / Ironing (According Length)', 1000],
  ]),
  ...salon('hair', 'Chemical Process / Hair Makeover', [
    ['Keratin (Starting Price)', 4000], ['Smoothning (Starting Price)', 5000], ['Straightening (Starting Price)', 5000],
    ['Nano Plastia', 5000], ['Botox (Starting Price)', 5000],
  ]),
  ...salon('hair', 'Hair Care', [
    ['Add - On Scrub', 500], ['Add - On Booster', 1500], ['fHair Spa', 1500], ['fHair Express Hair Spa', 2500],
    ['fHair Smooth & Anti-Frizz Experience Hair Spa', 3500],
  ]),
  ...salon('hair', 'Korean Scalp Treatments', [
    ['Add - On Blow Dry', 500], ['Add - On Mask', 1000], ['Express Scalp Treatment - 30 Mins', 2000], ['Dry Scalp Treatment', 3500],
    ['Oily Scalp Treatment', 3500], ['Dandruff Scalp Treatment', 3500], ['Hair Fall Scalp Treatment', 3500],
  ]),
  // ---- Hair colour ----
  ...salon('colour', 'Hair Colour', [
    ['Root Touch up', 1500], ['Root Touch up Amonia Free', 2000], ['Global Hair Colour (Starting Price)', 4500],
    ['Highlight', 5000], ['Highlight + Global Hair Colour', 6500], ['Balayage', 7000],
  ]),
  // ---- Skin & beauty ----
  ...salon('skin', 'Nail Treatment', [
    ['Basic Nail Paint (Hand / Leg)', 200], ['Gel Nail Paint Removal', 200], ['Dry Manicure', 300], ['Extensions Remove', 500],
    ['Gel Nail Paint', 600], ['Gel Nail Paint with Art', 1000], ['Temporary Extensions', 1000], ['Gel Extensions', 1500], ['Acrylic Extensions', 2200],
  ]),
  ...salon('skin', 'Manicure', [['D-tan', 800], ['Regular', 1500], ['Advance', 2000], ['Luxe', 3000]]),
  ...salon('skin', 'Pedicure', [['D-tan', 900], ['Regular', 1500], ['Advance', 2000], ['Luxe', 3000]]),
  ...salon('skin', 'Skin Treatment', [
    ['Clean up (Normal)', 1000], ['Anti Aging Massage', 1200], ['Clean up (Luxe)', 2000], ['Back Massage', 2000], ['Glow Facial Treatment', 3000],
    ['Skin Whitening Treatment', 3500], ['Luxury Facial', 4000], ['Body Polish', 4000], ['Body Massage', 4000], ['Korean Skin Treatment', 5000],
  ]),
  ...salon('skin', 'D-Tan', [['Face', 500], ['Full Back', 800], ['Half Body', 2000], ['Full Body', 4000]]),
  ...salon('skin', 'Bleach', [['Face', 500], ['Full Back', 800], ['Half Body', 2000], ['Full Body', 4000]]),
  ...salon('skin', 'Female Threading', [['Forehead', 50], ['Upperlips', 50], ['Chin/Lowerlips', 50], ['Eyebrows', 100], ['Side Lock', 100], ['Full Face', 300]]),
  ...salon('skin', 'Waxing — Lipo', [
    ['Up/chin Forehead', 200], ['Under Arms', 200], ['Full Face', 450], ['Full Hand', 500], ['Half Leg', 500], ['Stomach', 800],
    ['Full Front', 800], ['Full Back', 800], ['Full Leg', 900], ['Bikini Wax', 1000], ['Full Body', 4000],
  ]),
  ...salon('skin', 'Waxing — Brazilian', [['Up/chin Forehead', 400], ['Under Arms', 250], ['Full Face', 500], ['Bikini Wax', 1500]]),
  // ---- Male style ----
  ...salon('grooming', 'Gents & Styling', [['Hair Wash', 150], ['Beard Trim', 200], ['Basic Style', 200], ['Hair Cut', 300], ['Hair Cut (Boy)', 300], ['Curl Styling', 500]]),
  ...salon('grooming', 'Hair Spa / Hair Care', [['Head Massage', 800], ['Head Massage with Wash', 1000], ['Hair Spa', 1500], ['Dandruff Treatment', 2000], ['Advance Hair Spa', 3000]]),
  ...salon('grooming', 'Hair Colour', [['Root Touch up', 1000], ['Root Touch up Amonia Free', 1500], ['Highlight', 1500]]),
  // ---- Makeup drug store ----
  ...salon('makeup', 'Makeup Drug Store — Basic', [
    ['Kids Makeup', 1500], ['Party Makeup', 4000], ['Reception Bride', 7000], ['Engagement Bride', 8000],
    ['Bride : 1 Function', 15000], ['Bride : 3 Function', 30000], ['Bride : 4 Function', 37000],
  ]),
  ...salon('makeup', 'Makeup Drug Store — Luxe', [
    ['Party Makeup', 7000], ['Reception Bride', 15000], ['Engagement Bride', 14000],
    ['Bride : 1 Function', 20000], ['Bride : 3 Function', 40000], ['Bride : 4 Function', 45000],
  ]),
  // ---- Bridal & groom packages (unnamed in the printed menu: each package is its list of services + price) ----
  ...salon('bridal', 'Bridal Package', [
    ['Manicure + Pedicure • Facial (Luxe) • Full Body Wax', 12000],
    ['Manicure + Pedicure • Facial • Nails • Body Shiner • Full Body Wax', 18000],
    ['Manicure + Pedicure • Facial (2) • Nails • Body Shiner • Full Body Wax', 25000],
  ]),
  ...salon('bridal', 'Groom Package', [
    ['Haircut + Beard • Facial (Luxe) • Advance Spa', 6000],
    ['Manicure + Pedicure • Facial • Haircut + Beard', 9000],
    ['Manicure + Pedicure • Facial • Haircut + Beard • Korean Spa', 14000],
  ]),
];

module.exports = { MENU_VERSION, SALON_MENU_VERSION, CAFE_MENU, SALON_MENU };
