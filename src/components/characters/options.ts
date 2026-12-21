import type {
  Accessory,
  BackdropPattern,
  BackdropTint,
  CharacterConfig,
  EyeStyle,
  FootwearStyle,
  HairColor,
  HairStyle,
  HatStyle,
  IdleMotion,
  MouthStyle,
  OutfitColor,
  OutfitStyle,
  PantsColor,
  PetCompanion,
  Posture,
  SkinTone,
} from './types';

export interface OptionItem<T extends string = string> {
  value: T;
  label: string;
  labelEn: string;
}

export function localizeOptions<T extends string>(
  options: Array<OptionItem<T>>,
  locale: 'vi' | 'en'
): Array<{ value: T; label: string }> {
  return options.map((o) => ({
    value: o.value,
    label: locale === 'en' ? o.labelEn : o.label,
  }));
}

export const SKIN_OPTIONS: Array<OptionItem<SkinTone>> = [
  { value: 'ivory', label: 'Trắng sáng', labelEn: 'Fair ivory' },
  { value: 'warmBeige', label: 'Be ấm', labelEn: 'Warm beige' },
  { value: 'honey', label: 'Mật ong', labelEn: 'Honey' },
  { value: 'caramel', label: 'Caramel', labelEn: 'Caramel' },
  { value: 'espresso', label: 'Nâu trầm', labelEn: 'Espresso' },
];

export const GENDER_STYLE_OPTIONS: Array<OptionItem<'masculine' | 'feminine' | 'neutral'>> = [
  { value: 'masculine', label: 'Nam', labelEn: 'Masculine' },
  { value: 'feminine', label: 'Nữ', labelEn: 'Feminine' },
  { value: 'neutral', label: 'Trung tính', labelEn: 'Neutral' },
];

export const HAIR_STYLE_OPTIONS: Array<OptionItem<HairStyle>> = [
  { value: 'shortCrop', label: 'Tóc ngắn gọn', labelEn: 'Short crop' },
  { value: 'manBun', label: 'Tóc búi nam (man-bun)', labelEn: 'Man bun' },
  { value: 'longMale', label: 'Tóc dài nam (layer)', labelEn: 'Layered long' },
  { value: 'texturedQuiff', label: 'Vuốt nhẹ tự nhiên', labelEn: 'Textured quiff' },
  { value: 'sidePart', label: 'Rẽ ngôi', labelEn: 'Side part' },
  { value: 'curlyCloud', label: 'Xoăn bồng bềnh', labelEn: 'Curly cloud' },
  { value: 'wavyBob', label: 'Bob gợn sóng', labelEn: 'Wavy bob' },
  { value: 'longStraight', label: 'Dài suôn mượt', labelEn: 'Long straight' },
  { value: 'shoulderSweep', label: 'Ngang vai ôm nhẹ', labelEn: 'Shoulder sweep' },
  { value: 'highBun', label: 'Búi cao', labelEn: 'High bun' },
  { value: 'lowPonytail', label: 'Buộc thấp', labelEn: 'Low ponytail' },
  { value: 'braidedTwin', label: 'Tết hai bên', labelEn: 'Twin braids' },
  { value: 'pixie', label: 'Pixie cá tính', labelEn: 'Pixie cut' },
  { value: 'buzzFade', label: 'Đầu đinh', labelEn: 'Buzz cut' },
];

export const HAIR_COLOR_OPTIONS: Array<OptionItem<HairColor>> = [
  { value: 'jetBlack', label: 'Đen tuyền', labelEn: 'Jet black' },
  { value: 'espressoBrown', label: 'Nâu trầm', labelEn: 'Espresso brown' },
  { value: 'chestnut', label: 'Nâu hạt dẻ', labelEn: 'Chestnut' },
  { value: 'auburn', label: 'Nâu đỏ ấm', labelEn: 'Warm auburn' },
  { value: 'caramelBlonde', label: 'Vàng caramel', labelEn: 'Caramel blonde' },
  { value: 'bleachedBlonde', label: 'Vàng tẩy nổi bật', labelEn: 'Bleached blonde' },
  { value: 'ashBrown', label: 'Nâu khói', labelEn: 'Ash brown' },
  { value: 'silverMist', label: 'Bạc sương', labelEn: 'Silver mist' },
];

export const OUTFIT_STYLE_OPTIONS: Array<OptionItem<OutfitStyle>> = [
  { value: 'cableKnit', label: 'Len vặn thừng', labelEn: 'Cable knit sweater' },
  { value: 'peacoat', label: 'Áo khoác dạ', labelEn: 'Peacoat' },
  { value: 'winterCoat', label: 'Áo khoác lạnh mùa đông', labelEn: 'Winter coat' },
  { value: 'denimJacket', label: 'Áo khoác jean', labelEn: 'Denim jacket' },
  { value: 'hoodie', label: 'Áo hoodie', labelEn: 'Hoodie' },
  { value: 'leetcodeJacket', label: 'Áo khoác LeetCode', labelEn: 'LeetCode jacket' },
  { value: 'turtleneckVest', label: 'Áo cổ lọ + gile', labelEn: 'Turtleneck + vest' },
  { value: 'cardigan', label: 'Áo cardigan', labelEn: 'Cardigan' },
  { value: 'scarfWrap', label: 'Áo len choàng khăn', labelEn: 'Scarf wrap sweater' },
  { value: 'pufferVest', label: 'Áo phao gile', labelEn: 'Puffer vest' },
  { value: 'hoodieCoat', label: 'Áo mũ trùm ấm', labelEn: 'Hooded coat' },
  { value: 'shawl', label: 'Áo choàng vai', labelEn: 'Warm shawl' },
  { value: 'fairIsle', label: 'Áo len họa tiết Noel', labelEn: 'Fair Isle sweater' },
  { value: 'collaredSweater', label: 'Áo len cổ sơ mi', labelEn: 'Collared sweater' },
  { value: 'dressShirt', label: 'Áo sơ mi', labelEn: 'Dress shirt' },
];

export const COLOR_OPTIONS: Array<OptionItem<OutfitColor>> = [
  { value: 'forestGreen', label: 'Xanh thông (#234D3C)', labelEn: 'Forest green' },
  { value: 'burgundy', label: 'Đỏ rượu (#9E3545)', labelEn: 'Burgundy' },
  { value: 'warmIvory', label: 'Kem ngà (#EFE7DA)', labelEn: 'Warm ivory' },
  { value: 'crispWhite', label: 'Trắng tinh (#FFFFFF)', labelEn: 'Crisp white' },
  { value: 'champagneGold', label: 'Vàng champagne (#C7A66B)', labelEn: 'Champagne gold' },
  { value: 'dustyRose', label: 'Hồng phấn (#DFB0B2)', labelEn: 'Dusty rose' },
  { value: 'softPink', label: 'Hồng ngọt (#EEA7B8)', labelEn: 'Soft pink' },
  { value: 'sunnyYellow', label: 'Vàng ấm (#E6B83A)', labelEn: 'Sunny yellow' },
  { value: 'denimBlue', label: 'Xanh jean (#3D6794)', labelEn: 'Denim blue' },
  { value: 'skyBlue', label: 'Xanh dương (#5E8FB8)', labelEn: 'Sky blue' },
  { value: 'warmBrown', label: 'Nâu ấm (#6B5144)', labelEn: 'Warm brown' },
  { value: 'slatePine', label: 'Xanh xám thông', labelEn: 'Slate pine' },
  { value: 'oatmeal', label: 'Yến mạch', labelEn: 'Oatmeal' },
  { value: 'jetBlack', label: 'Đen tuyền (#1B1E26)', labelEn: 'Jet black' },
];

export const HAT_OPTIONS: Array<OptionItem<HatStyle>> = [
  { value: 'none', label: 'Không đội mũ', labelEn: 'No headwear' },
  { value: 'swimGoggles', label: 'Kính bơi trên trán', labelEn: 'Swim goggles (forehead)' },
  { value: 'gradCapBlue', label: 'Mũ tốt nghiệp xanh dương', labelEn: 'Blue graduation cap' },
  { value: 'backwardCap', label: 'Nón lưỡi trai đội ngược', labelEn: 'Backward cap' },
  { value: 'santaHat', label: 'Mũ ông già Noel', labelEn: 'Santa hat' },
  { value: 'ribbedBeanie', label: 'Mũ len quả bông', labelEn: 'Pom-pom beanie' },
  { value: 'beret', label: 'Mũ nồi', labelEn: 'Beret' },
  { value: 'antlerBand', label: 'Băng đô tuần lộc', labelEn: 'Reindeer antlers' },
  { value: 'earmuffs', label: 'Chụp tai mùa đông', labelEn: 'Winter earmuffs' },
];

export const ACCESSORY_OPTIONS: Array<OptionItem<Accessory>> = [
  { value: 'none', label: 'Không phụ kiện', labelEn: 'No accessory' },
  { value: 'duckSwimRing', label: 'Phao bơi con vịt vàng', labelEn: 'Rubber duck swim ring' },
  { value: 'orangeHeadphones', label: 'Tai nghe màu cam', labelEn: 'Orange headphones' },
  { value: 'fishingRod', label: 'Cần câu cá', labelEn: 'Fishing rod' },
  { value: 'germanFlag', label: 'Cờ Đức', labelEn: 'German flag' },
  { value: 'badmintonRacket', label: 'Vợt cầu lông', labelEn: 'Badminton racket' },
  { value: 'matchaLatte', label: 'Ly Matcha Latte', labelEn: 'Iced Matcha Latte' },
  { value: 'paintPalette', label: 'Bảng màu & cọ vẽ tranh', labelEn: 'Paint palette & brush' },
  { value: 'microphone', label: 'Cầm micro', labelEn: 'Microphone' },
  { value: 'chineseCalligraphy', label: 'Viết thư pháp tiếng Trung', labelEn: 'Calligraphy scroll' },
  { value: 'carryBackpack', label: 'Xách ba lô như vali', labelEn: 'Carry backpack' },
  { value: 'chageeTea', label: 'Ly trà sữa Chagee', labelEn: 'Chagee milk tea' },
  { value: 'gameController', label: 'Tay cầm chơi game', labelEn: 'Game controller' },
  { value: 'dumbbell', label: 'Cầm cục tạ gym', labelEn: 'Gym dumbbell' },
  { value: 'bingsuBowl', label: 'Tô Bingsu xoài', labelEn: 'Mango bingsu bowl' },
  { value: 'gundamModel', label: 'Mô hình Gundam dưới chân', labelEn: 'Gundam figure' },
  { value: 'cocoaMug', label: 'Ly cacao nóng bốc khói', labelEn: 'Steaming cocoa mug' },
  { value: 'giftBox', label: 'Ôm hộp quà Giáng sinh', labelEn: 'Christmas gift box' },
  { value: 'openBook', label: 'Cuốn sách mở', labelEn: 'Open book' },
  { value: 'headphones', label: 'Tai nghe ấm áp', labelEn: 'Cozy headphones' },
  { value: 'candyCane', label: 'Kẹo gậy Giáng sinh', labelEn: 'Candy cane' },
  { value: 'pineBranch', label: 'Cành thông nhỏ', labelEn: 'Pine branch' },
  { value: 'lantern', label: 'Đèn lồng ấm áp', labelEn: 'Warm lantern' },
];

export const IDLE_MOTION_OPTIONS: Array<OptionItem<IdleMotion>> = [
  { value: 'hug-gift', label: 'Đứng yên dịu nhẹ', labelEn: 'Gentle breathing' },
  { value: 'wave', label: 'Vẫy tay chào', labelEn: 'Waving hand' },
  { value: 'head-tilt', label: 'Lắc đầu dễ thương', labelEn: 'Cute head tilt' },
  { value: 'hat-tip', label: 'Nhún nhảy vui vẻ', labelEn: 'Cheerful bounce' },
];

export function resolveVisibleIdleMotion(idleMotion: IdleMotion): IdleMotion {
  if (idleMotion === 'wave' || idleMotion === 'head-tilt' || idleMotion === 'hat-tip') {
    return idleMotion;
  }
  return 'hug-gift';
}

export const POSTURE_OPTIONS: Array<OptionItem<Posture>> = [
  { value: 'relaxed', label: 'Thoải mái', labelEn: 'Relaxed' },
  { value: 'cheerful', label: 'Vui tươi', labelEn: 'Cheerful' },
  { value: 'cozyLean', label: 'Nghiêng ấm áp', labelEn: 'Cozy lean' },
  { value: 'presenting', label: 'Đưa quà nhẹ', labelEn: 'Presenting' },
];

export const BACKDROP_OPTIONS: Array<OptionItem<BackdropTint>> = [
  { value: 'cream', label: 'Kem ấm', labelEn: 'Warm cream' },
  { value: 'sage', label: 'Xanh lá dịu', labelEn: 'Soft sage' },
  { value: 'rose', label: 'Hồng phấn', labelEn: 'Dusty rose' },
  { value: 'gold', label: 'Vàng nhạt', labelEn: 'Soft gold' },
  { value: 'cocoa', label: 'Nâu cacao', labelEn: 'Warm cocoa' },
  { value: 'pine', label: 'Xanh thông nhạt', labelEn: 'Light pine' },
];

export const BACKDROP_PATTERN_OPTIONS: Array<OptionItem<BackdropPattern>> = [
  { value: 'sparkles', label: 'Lấp lánh mặc định', labelEn: 'Classic sparkles' },
  { value: 'snowflakes', label: 'Bông tuyết mùa đông', labelEn: 'Snowflakes' },
  { value: 'hearts', label: 'Trái tim ấm áp', labelEn: 'Warm hearts' },
  { value: 'holly', label: 'Lá tầm gửi Noel', labelEn: 'Holly leaves' },
  { value: 'stars', label: 'Đêm sao vàng', labelEn: 'Golden stars' },
  { value: 'clean', label: 'Tối giản trơn', labelEn: 'Minimal plain' },
];

export const FOOTWEAR_OPTIONS: Array<OptionItem<FootwearStyle>> = [
  { value: 'whiteSneakers', label: 'Giày sneaker trắng', labelEn: 'White sneakers' },
  { value: 'sportSneakers', label: 'Giày sneaker thể thao', labelEn: 'Sport sneakers' },
  { value: 'sandals', label: 'Dép sandal', labelEn: 'Strappy sandals' },
  { value: 'boots', label: 'Bốt mùa đông nâu', labelEn: 'Brown winter boots' },
  { value: 'loafers', label: 'Giày tây / Loafer', labelEn: 'Dress loafers' },
  { value: 'maryJanes', label: 'Giày búp bê / Mary Jane', labelEn: 'Mary Janes' },
  { value: 'gymSlides', label: 'Dép lê thể thao (đủ 2 chiếc)', labelEn: 'Gym slides (pair)' },
  { value: 'missingOneSlipper', label: 'Mất 1 chiếc dép (tập gym)', labelEn: 'Missing one slide' },
];

export const PANTS_COLOR_OPTIONS: Array<OptionItem<PantsColor>> = [
  { value: 'charcoal', label: 'Đen than', labelEn: 'Charcoal' },
  { value: 'beige', label: 'Be kem (Khaki)', labelEn: 'Khaki beige' },
  { value: 'denimBlue', label: 'Xanh jean', labelEn: 'Denim blue' },
  { value: 'navy', label: 'Xanh navy', labelEn: 'Navy' },
  { value: 'olive', label: 'Xanh rêu (Olive)', labelEn: 'Olive green' },
  { value: 'warmBrown', label: 'Nâu cacao', labelEn: 'Warm brown' },
  { value: 'cream', label: 'Trắng kem', labelEn: 'Cream' },
];

export const EYE_STYLE_OPTIONS: Array<OptionItem<EyeStyle>> = [
  { value: 'open', label: 'Mở mắt', labelEn: 'Open eyes' },
  { value: 'happyClosed', label: 'Nhắm cả hai khi cười', labelEn: 'Happy closed eyes' },
  { value: 'wink', label: 'Nháy 1 mắt', labelEn: 'Wink' },
];

export const MOUTH_STYLE_OPTIONS: Array<OptionItem<MouthStyle>> = [
  { value: 'smile', label: 'Mỉm cười nhẹ', labelEn: 'Gentle smile' },
  { value: 'wideSmile', label: 'Cười tươi', labelEn: 'Bright smile' },
  { value: 'bigLaugh', label: 'Cười hết miệng', labelEn: 'Big laugh' },
  { value: 'singing', label: 'Đang hát', labelEn: 'Singing' },
];

export const PET_COMPANION_OPTIONS: Array<OptionItem<PetCompanion>> = [
  { value: 'none', label: 'Không có thú cưng', labelEn: 'No pets' },
  { value: 'threeCats', label: '3 chú mèo dễ thương', labelEn: '3 cute cats' },
  { value: 'whiteTabbyCat', label: '1 bé mèo mướp trắng', labelEn: '1 white tabby cat' },
  { value: 'whiteTabbyAndCowCat', label: '1 mèo mướp trắng & 1 mèo bò sữa', labelEn: '1 white tabby & 1 cow cat' },
  { value: 'twoWhiteCats', label: '2 bé mèo trắng mái đen', labelEn: '2 white cats (black bangs)' },
  { value: 'twoCorgis', label: '2 bé chó Corgi', labelEn: '2 Corgis' },
  { value: 'threeDogsBlackYellow', label: '2 chó đen & 1 chó vàng', labelEn: '2 black & 1 yellow dog' },
];

export function resolveEyeStyle(
  config: Pick<CharacterConfig, 'eyeStyle' | 'expression'>
): EyeStyle {
  if (config.eyeStyle) {
    return config.eyeStyle;
  }
  if (
    config.expression === 'bigLaugh' ||
    config.expression === 'squintSmile' ||
    config.expression === 'singing'
  ) {
    return 'happyClosed';
  }
  return 'open';
}

export function resolveMouthStyle(
  config: Pick<CharacterConfig, 'mouthStyle' | 'expression'>
): MouthStyle {
  if (config.mouthStyle) {
    return config.mouthStyle;
  }
  if (config.expression === 'bigLaugh') {
    return 'bigLaugh';
  }
  if (config.expression === 'singing') {
    return 'singing';
  }
  if (config.expression === 'squintSmile') {
    return 'wideSmile';
  }
  return 'smile';
}
