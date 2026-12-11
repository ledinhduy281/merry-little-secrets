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

export const SKIN_OPTIONS: Array<{ value: SkinTone; label: string }> = [
  { value: 'ivory', label: 'Trắng sáng' },
  { value: 'warmBeige', label: 'Be ấm' },
  { value: 'honey', label: 'Mật ong' },
  { value: 'caramel', label: 'Caramel' },
  { value: 'espresso', label: 'Nâu trầm' },
];

export const GENDER_STYLE_OPTIONS: Array<{
  value: 'masculine' | 'feminine' | 'neutral';
  label: string;
}> = [
  { value: 'masculine', label: 'Nam' },
  { value: 'feminine', label: 'Nữ' },
  { value: 'neutral', label: 'Trung tính' },
];

export const HAIR_STYLE_OPTIONS: Array<{ value: HairStyle; label: string }> = [
  { value: 'shortCrop', label: 'Tóc ngắn gọn' },
  { value: 'manBun', label: 'Tóc búi nam (man-bun)' },
  { value: 'longMale', label: 'Tóc dài nam (layer)' },
  { value: 'texturedQuiff', label: 'Vuốt nhẹ tự nhiên' },
  { value: 'sidePart', label: 'Rẽ ngôi' },
  { value: 'curlyCloud', label: 'Xoăn bồng bềnh' },
  { value: 'wavyBob', label: 'Bob gợn sóng' },
  { value: 'longStraight', label: 'Dài suôn mượt' },
  { value: 'shoulderSweep', label: 'Ngang vai ôm nhẹ' },
  { value: 'highBun', label: 'Búi cao' },
  { value: 'lowPonytail', label: 'Buộc thấp' },
  { value: 'braidedTwin', label: 'Tết hai bên' },
  { value: 'pixie', label: 'Pixie cá tính' },
  { value: 'buzzFade', label: 'Đầu đinh' },
];

export const HAIR_COLOR_OPTIONS: Array<{ value: HairColor; label: string }> = [
  { value: 'jetBlack', label: 'Đen tuyền' },
  { value: 'espressoBrown', label: 'Nâu trầm' },
  { value: 'chestnut', label: 'Nâu hạt dẻ' },
  { value: 'auburn', label: 'Nâu đỏ ấm' },
  { value: 'caramelBlonde', label: 'Vàng caramel' },
  { value: 'bleachedBlonde', label: 'Vàng tẩy nổi bật' },
  { value: 'ashBrown', label: 'Nâu khói' },
  { value: 'silverMist', label: 'Bạc sương' },
];

export const OUTFIT_STYLE_OPTIONS: Array<{ value: OutfitStyle; label: string }> = [
  { value: 'cableKnit', label: 'Len vặn thừng' },
  { value: 'peacoat', label: 'Áo khoác dạ' },
  { value: 'winterCoat', label: 'Áo khoác lạnh mùa đông' },
  { value: 'denimJacket', label: 'Áo khoác jean' },
  { value: 'hoodie', label: 'Áo hoodie' },
  { value: 'turtleneckVest', label: 'Áo cổ lọ + gile' },
  { value: 'cardigan', label: 'Áo cardigan' },
  { value: 'scarfWrap', label: 'Áo len choàng khăn' },
  { value: 'pufferVest', label: 'Áo phao gile' },
  { value: 'hoodieCoat', label: 'Áo mũ trùm ấm' },
  { value: 'shawl', label: 'Áo choàng vai' },
  { value: 'fairIsle', label: 'Áo len họa tiết Noel' },
  { value: 'collaredSweater', label: 'Áo len cổ sơ mi' },
  { value: 'dressShirt', label: 'Áo sơ mi' },
];

export const COLOR_OPTIONS: Array<{ value: OutfitColor; label: string }> = [
  { value: 'forestGreen', label: 'Xanh thông (#234D3C)' },
  { value: 'burgundy', label: 'Đỏ rượu (#9E3545)' },
  { value: 'warmIvory', label: 'Kem ngà (#EFE7DA)' },
  { value: 'crispWhite', label: 'Trắng tinh (#FFFFFF)' },
  { value: 'champagneGold', label: 'Vàng champagne (#C7A66B)' },
  { value: 'dustyRose', label: 'Hồng phấn (#DFB0B2)' },
  { value: 'softPink', label: 'Hồng ngọt (#EEA7B8)' },
  { value: 'sunnyYellow', label: 'Vàng ấm (#E6B83A)' },
  { value: 'denimBlue', label: 'Xanh jean (#3D6794)' },
  { value: 'skyBlue', label: 'Xanh dương (#5E8FB8)' },
  { value: 'warmBrown', label: 'Nâu ấm (#6B5144)' },
  { value: 'slatePine', label: 'Xanh xám thông' },
  { value: 'oatmeal', label: 'Yến mạch' },
];

export const HAT_OPTIONS: Array<{ value: HatStyle; label: string }> = [
  { value: 'none', label: 'Không đội mũ' },
  { value: 'gradCapBlue', label: 'Mũ tốt nghiệp xanh dương' },
  { value: 'backwardCap', label: 'Nón lưỡi trai đội ngược' },
  { value: 'santaHat', label: 'Mũ ông già Noel' },
  { value: 'ribbedBeanie', label: 'Mũ len quả bông' },
  { value: 'beret', label: 'Mũ nồi' },
  { value: 'antlerBand', label: 'Băng đô tuần lộc' },
  { value: 'earmuffs', label: 'Chụp tai mùa đông' },
];

export const ACCESSORY_OPTIONS: Array<{ value: Accessory; label: string }> = [
  { value: 'none', label: 'Không phụ kiện' },
  { value: 'orangeHeadphones', label: 'Tai nghe màu cam' },
  { value: 'fishingRod', label: 'Cần câu cá' },
  { value: 'germanFlag', label: 'Cờ Đức' },
  { value: 'badmintonRacket', label: 'Vợt cầu lông' },
  { value: 'matchaLatte', label: 'Ly Matcha Latte' },
  { value: 'paintPalette', label: 'Bảng màu & cọ vẽ tranh' },
  { value: 'microphone', label: 'Cầm micro' },
  { value: 'chineseCalligraphy', label: 'Viết thư pháp tiếng Trung' },
  { value: 'carryBackpack', label: 'Xách ba lô như vali' },
  { value: 'chageeTea', label: 'Ly trà sữa Chagee' },
  { value: 'gameController', label: 'Tay cầm chơi game' },
  { value: 'dumbbell', label: 'Cầm cục tạ gym' },
  { value: 'bingsuBowl', label: 'Tô Bingsu xoài' },
  { value: 'gundamModel', label: 'Mô hình Gundam dưới chân' },
  { value: 'cocoaMug', label: 'Ly cacao nóng bốc khói' },
  { value: 'giftBox', label: 'Ôm hộp quà Giáng sinh' },
  { value: 'openBook', label: 'Cuốn sách mở' },
  { value: 'headphones', label: 'Tai nghe ấm áp' },
  { value: 'candyCane', label: 'Kẹo gậy Giáng sinh' },
  { value: 'pineBranch', label: 'Cành thông nhỏ' },
  { value: 'lantern', label: 'Đèn lồng ấm áp' },
];

export const IDLE_MOTION_OPTIONS: Array<{ value: IdleMotion; label: string }> = [
  { value: 'hug-gift', label: 'Đứng yên dịu nhẹ' },
  { value: 'wave', label: 'Vẫy tay chào' },
  { value: 'head-tilt', label: 'Lắc đầu dễ thương' },
  { value: 'hat-tip', label: 'Nhún nhảy vui vẻ' },
];

export function resolveVisibleIdleMotion(idleMotion: IdleMotion): IdleMotion {
  if (idleMotion === 'wave' || idleMotion === 'head-tilt' || idleMotion === 'hat-tip') {
    return idleMotion;
  }
  return 'hug-gift';
}

export const POSTURE_OPTIONS: Array<{ value: Posture; label: string }> = [
  { value: 'relaxed', label: 'Thoải mái' },
  { value: 'cheerful', label: 'Vui tươi' },
  { value: 'cozyLean', label: 'Nghiêng ấm áp' },
  { value: 'presenting', label: 'Đưa quà nhẹ' },
];

export const BACKDROP_OPTIONS: Array<{ value: BackdropTint; label: string }> = [
  { value: 'cream', label: 'Kem ấm' },
  { value: 'sage', label: 'Xanh lá dịu' },
  { value: 'rose', label: 'Hồng phấn' },
  { value: 'gold', label: 'Vàng nhạt' },
  { value: 'cocoa', label: 'Nâu cacao' },
  { value: 'pine', label: 'Xanh thông nhạt' },
];

export const BACKDROP_PATTERN_OPTIONS: Array<{ value: BackdropPattern; label: string }> = [
  { value: 'sparkles', label: 'Lấp lánh mặc định' },
  { value: 'snowflakes', label: 'Bông tuyết mùa đông' },
  { value: 'hearts', label: 'Trái tim ấm áp' },
  { value: 'holly', label: 'Lá tầm gửi Noel' },
  { value: 'stars', label: 'Đêm sao vàng' },
  { value: 'clean', label: 'Tối giản trơn' },
];

export const FOOTWEAR_OPTIONS: Array<{ value: FootwearStyle; label: string }> = [
  { value: 'whiteSneakers', label: 'Giày sneaker trắng' },
  { value: 'sportSneakers', label: 'Giày sneaker thể thao' },
  { value: 'boots', label: 'Bốt mùa đông nâu' },
  { value: 'loafers', label: 'Giày tây / Loafer' },
  { value: 'maryJanes', label: 'Giày búp bê / Mary Jane' },
  { value: 'gymSlides', label: 'Dép lê thể thao (đủ 2 chiếc)' },
  { value: 'missingOneSlipper', label: 'Mất 1 chiếc dép (tập gym)' },
];

export const PANTS_COLOR_OPTIONS: Array<{ value: PantsColor; label: string }> = [
  { value: 'charcoal', label: 'Đen than' },
  { value: 'beige', label: 'Be kem (Khaki)' },
  { value: 'denimBlue', label: 'Xanh jean' },
  { value: 'navy', label: 'Xanh navy' },
  { value: 'olive', label: 'Xanh rêu (Olive)' },
  { value: 'warmBrown', label: 'Nâu cacao' },
  { value: 'cream', label: 'Trắng kem' },
];

export const EYE_STYLE_OPTIONS: Array<{ value: EyeStyle; label: string }> = [
  { value: 'open', label: 'Mở mắt' },
  { value: 'happyClosed', label: 'Nhắm cả hai khi cười' },
  { value: 'wink', label: 'Nháy 1 mắt' },
];

export const MOUTH_STYLE_OPTIONS: Array<{ value: MouthStyle; label: string }> = [
  { value: 'smile', label: 'Mỉm cười nhẹ' },
  { value: 'wideSmile', label: 'Cười tươi' },
  { value: 'bigLaugh', label: 'Cười hết miệng' },
  { value: 'singing', label: 'Đang hát' },
];

export const PET_COMPANION_OPTIONS: Array<{ value: PetCompanion; label: string }> = [
  { value: 'none', label: 'Không có thú cưng' },
  { value: 'threeCats', label: '3 chú mèo dễ thương' },
  { value: 'whiteTabbyCat', label: '1 bé mèo mướp trắng' },
  { value: 'whiteTabbyAndCowCat', label: '1 mèo mướp trắng & 1 mèo bò sữa' },
  { value: 'twoWhiteCats', label: '2 bé mèo trắng mái đen' },
  { value: 'twoCorgis', label: '2 bé chó Corgi' },
  { value: 'threeDogsBlackYellow', label: '2 chó đen & 1 chó vàng' },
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
