export type SkinTone = 'ivory' | 'warmBeige' | 'honey' | 'caramel' | 'espresso';

export type HairStyle =
  | 'shortCrop'
  | 'manBun'
  | 'longMale'
  | 'wavyBob'
  | 'highBun'
  | 'sidePart'
  | 'curlyCloud'
  | 'longStraight'
  | 'pixie'
  | 'texturedQuiff'
  | 'lowPonytail'
  | 'braidedTwin'
  | 'shoulderSweep'
  | 'buzzFade';

export type HairColor =
  | 'jetBlack'
  | 'espressoBrown'
  | 'chestnut'
  | 'caramelBlonde'
  | 'bleachedBlonde'
  | 'auburn'
  | 'ashBrown'
  | 'silverMist';

export type OutfitStyle =
  | 'cableKnit'
  | 'peacoat'
  | 'turtleneckVest'
  | 'cardigan'
  | 'scarfWrap'
  | 'pufferVest'
  | 'hoodieCoat'
  | 'hoodie'
  | 'denimJacket'
  | 'winterCoat'
  | 'shawl'
  | 'fairIsle'
  | 'collaredSweater'
  | 'dressShirt'
  | 'haoriTracksuit'
  | 'leetcodeJacket';

export type OutfitColor =
  | 'forestGreen'
  | 'burgundy'
  | 'warmIvory'
  | 'crispWhite'
  | 'champagneGold'
  | 'dustyRose'
  | 'softPink'
  | 'sunnyYellow'
  | 'denimBlue'
  | 'skyBlue'
  | 'warmBrown'
  | 'slatePine'
  | 'oatmeal'
  | 'jetBlack';

export type Posture = 'relaxed' | 'cheerful' | 'cozyLean' | 'presenting';

export type HatStyle =
  | 'none'
  | 'santaHat'
  | 'ribbedBeanie'
  | 'beret'
  | 'antlerBand'
  | 'earmuffs'
  | 'gradCapBlue'
  | 'backwardCap'
  | 'swimGoggles';

export type Accessory =
  | 'none'
  | 'cocoaMug'
  | 'giftBox'
  | 'openBook'
  | 'headphones'
  | 'orangeHeadphones'
  | 'candyCane'
  | 'pineBranch'
  | 'lantern'
  | 'threeCats'
  | 'fishingRod'
  | 'germanFlag'
  | 'badmintonRacket'
  | 'matchaLatte'
  | 'paintPalette'
  | 'chineseCalligraphy'
  | 'microphone'
  | 'carryBackpack'
  | 'chageeTea'
  | 'bingsuBowl'
  | 'gundamModel'
  | 'gameController'
  | 'dumbbell'
  | 'duckSwimRing';

export type IdleMotion = 'wave' | 'sip-cocoa' | 'hug-gift' | 'scarf-sway' | 'head-tilt' | 'hat-tip';

export type EntranceMotion = 'wave-in' | 'gentle-hop' | 'cozy-peek' | 'gift-flourish';

export type BackdropTint = 'cream' | 'sage' | 'rose' | 'gold' | 'cocoa' | 'pine';

export type BackdropPattern = 'sparkles' | 'snowflakes' | 'hearts' | 'holly' | 'stars' | 'clean';

export type FootwearStyle =
  | 'boots'
  | 'whiteSneakers'
  | 'sportSneakers'
  | 'loafers'
  | 'maryJanes'
  | 'gymSlides'
  | 'missingOneSlipper'
  | 'sandals';

export type PantsColor =
  | 'charcoal'
  | 'beige'
  | 'denimBlue'
  | 'navy'
  | 'olive'
  | 'warmBrown'
  | 'cream';

export type EyeStyle = 'open' | 'happyClosed' | 'wink';

export type MouthStyle = 'smile' | 'wideSmile' | 'bigLaugh' | 'singing';

export type PetCompanion =
  | 'none'
  | 'threeCats'
  | 'whiteTabbyCat'
  | 'whiteTabbyAndCowCat'
  | 'twoWhiteCats'
  | 'twoCorgis'
  | 'threeDogsBlackYellow';

export interface CharacterConfig {
  skinTone: SkinTone;
  hairStyle: HairStyle;
  hairColor: HairColor;
  outfitStyle: OutfitStyle;
  outfitPrimary: OutfitColor;
  outfitAccent: OutfitColor;
  posture: Posture;
  hat: HatStyle;
  accessory: Accessory;
  idleMotion: IdleMotion;
  entranceMotion: EntranceMotion;
  backdropTint: BackdropTint;
  backdropPattern?: BackdropPattern;
  genderStyle?: 'masculine' | 'feminine' | 'neutral';
  bodyBuild?: 'regular' | 'muscular';
  expression?: 'smile' | 'bigLaugh' | 'squintSmile' | 'singing';
  eyeStyle?: EyeStyle;
  mouthStyle?: MouthStyle;
  pantsColor?: PantsColor;
  footwear?: FootwearStyle;
  hasGlasses?: boolean;
  glassesStyle?: 'round' | 'tintedSunglasses';
  hasEarring?: boolean;
  hasFreckles?: boolean;
  rosyCheeks?: boolean;
  hasFestivePin?: boolean;
  scarfVisible?: boolean;
  petCompanion?: PetCompanion;
}
