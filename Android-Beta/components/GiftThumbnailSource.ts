import { Image } from 'react-native';

const GIFT_THUMBNAILS: Record<string, any> = {
  'popular-crystal-heart': require('../assets/popular-crystal-heart-thumbnail.png'),
  'popular-money-gun': require('../assets/popular-money-gun-thumbnail.png'),
  'popular-fireworks': require('../assets/popular-fireworks-thumbnail.png'),
  'Supercar-Transparent-Test': require('../assets/supercar-racing-v2-thumbnail.png'),
  'Universe-Transparent-Test': require('../assets/GiftThumbnails/Universe-Transparent-Test.png'),
  'White-Snow-Lion-Clean-Top-Line': require('../assets/GiftThumbnails/White-Snow-Lion-Clean-Top-Line.png'),
  'LiveSocial_White_Unicorn_Transparent': require('../assets/GiftThumbnails/LiveSocial_White_Unicorn_Transparent.png'),
  'LiveSocial-White-Arabian-Royal-Gift': require('../assets/GiftThumbnails/LiveSocial-White-Arabian-Royal-Gift.png'),
  'LiveSocial-Dubai-Desert-Safari': require('../assets/GiftThumbnails/LiveSocial-Dubai-Desert-Safari.png'),
  'LiveSocial_Atlantis_Dubai_Transparent': require('../assets/GiftThumbnails/LiveSocial_Atlantis_Dubai_Transparent.png'),
  'LiveSocial_Private_Jet_Transparent': require('../assets/royal-pink-jet-thumbnail.png'),
  'LiveSocial_Luxury_Villa_Balanced_Transparent': require('../assets/GiftThumbnails/LiveSocial_Luxury_Villa_Balanced_Transparent.png'),
  'LiveSocial_Popular_Bunny_Heart_Premium': require('../assets/GiftThumbnails/LiveSocial_Popular_Bunny_Heart_Premium.png'),
  'LiveSocial_Popular_Cheers_Premium': require('../assets/GiftThumbnails/LiveSocial_Popular_Cheers_Premium.png'),
  'LiveSocial_Popular_Corgi_Premium': require('../assets/GiftThumbnails/LiveSocial_Popular_Corgi_Premium.png'),
  'LiveSocial_Popular_Cute_Kitten_Premium': require('../assets/GiftThumbnails/LiveSocial_Popular_Cute_Kitten_Premium.png'),
  'LiveSocial_Popular_Finger_Heart_Premium': require('../assets/GiftThumbnails/LiveSocial_Popular_Finger_Heart_Premium.png'),
  'LiveSocial_Popular_Heart_Balloons_Premium': require('../assets/GiftThumbnails/LiveSocial_Popular_Heart_Balloons_Premium.png'),
  'LiveSocial_Popular_Mini_Fireworks_Premium': require('../assets/GiftThumbnails/LiveSocial_Popular_Mini_Fireworks_Premium.png'),
  'LiveSocial_Popular_Pink_Heart_Premium': require('../assets/GiftThumbnails/LiveSocial_Popular_Pink_Heart_Premium.png'),
  'LiveSocial_Popular_Rose_Premium': require('../assets/GiftThumbnails/LiveSocial_Popular_Rose_Premium.png'),
  'LiveSocial_Popular_Teddy_Heart_Premium': require('../assets/GiftThumbnails/LiveSocial_Popular_Teddy_Heart_Premium.png'),
  'LiveSocial_Popular_Butterfly': require('../assets/GiftThumbnails/LiveSocial_Popular_Butterfly.png'),
  'LiveSocial_Popular_Ice_Cream': require('../assets/GiftThumbnails/LiveSocial_Popular_Ice_Cream.png'),
  'LiveSocial_Popular_Sunshine': require('../assets/GiftThumbnails/LiveSocial_Popular_Sunshine.png'),
  'LiveSocial_Popular_Sweet_Donut': require('../assets/GiftThumbnails/LiveSocial_Popular_Sweet_Donut.png'),
  'LiveSocial_Popular_Baby_Panda': require('../assets/GiftThumbnails/LiveSocial_Popular_Baby_Panda.png'),
  'LiveSocial_Popular_Surprise_Box': require('../assets/GiftThumbnails/LiveSocial_Popular_Surprise_Box.png'),
  'LiveSocial_Popular_Baby_Fox': require('../assets/GiftThumbnails/LiveSocial_Popular_Baby_Fox.png'),
  'LiveSocial_Popular_Rainbow': require('../assets/GiftThumbnails/LiveSocial_Popular_Rainbow.png'),
  'LiveSocial_Popular_Happy_Duck': require('../assets/GiftThumbnails/LiveSocial_Popular_Happy_Duck.png'),
  'LiveSocial_Popular_Birthday_Cupcake': require('../assets/GiftThumbnails/LiveSocial_Popular_Birthday_Cupcake.png'),
  'LiveSocial_Standard_Crystal_Perfume': require('../assets/GiftThumbnails/LiveSocial_Standard_Crystal_Perfume.png'),
  'LiveSocial_Standard_Diamond_Microphone': require('../assets/GiftThumbnails/LiveSocial_Standard_Diamond_Microphone.png'),
  'LiveSocial_Standard_Ruby_Lantern': require('../assets/GiftThumbnails/LiveSocial_Standard_Ruby_Lantern.png'),
  'LiveSocial_Standard_Royal_Headphones': require('../assets/GiftThumbnails/LiveSocial_Standard_Royal_Headphones.png'),
  'LiveSocial_Standard_Macaron_Tower': require('../assets/GiftThumbnails/LiveSocial_Standard_Macaron_Tower.png'),
  'LiveSocial_Standard_Heart_Potion': require('../assets/GiftThumbnails/LiveSocial_Standard_Heart_Potion.png'),
  'LiveSocial_Standard_Royal_Roses': require('../assets/GiftThumbnails/LiveSocial_Standard_Royal_Roses.png'),
  'LiveSocial_Standard_Golden_Teddy': require('../assets/GiftThumbnails/LiveSocial_Standard_Golden_Teddy.png'),
  'LiveSocial_Standard_Crystal_Butterfly': require('../assets/GiftThumbnails/LiveSocial_Standard_Crystal_Butterfly.png'),
  'LiveSocial_Standard_Royal_Cupcake': require('../assets/GiftThumbnails/LiveSocial_Standard_Royal_Cupcake.png'),
  'LiveSocial_Standard_Swan_Love': require('../assets/GiftThumbnails/LiveSocial_Standard_Swan_Love.png'),
  'LiveSocial_Standard_Ruby_Treasure': require('../assets/GiftThumbnails/LiveSocial_Standard_Ruby_Treasure.png'),
  'LiveSocial_Bullet_Train_Transparent': require('../assets/GiftThumbnails/LiveSocial_Bullet_Train_Transparent.png'),
  'LiveSocial_Wolf_Moon_Transparent': require('../assets/wolf-moon-v2-thumbnail.png'),
  'LiveSocial_Eagle_Transparent': require('../assets/GiftThumbnails/LiveSocial_Eagle_Transparent.png'),
  'LiveSocial_Lion_NoGreenHalo_16x9': require('../assets/legend-lion-thumbnail-v3.png'),
  'LiveSocial_Black_Tiger_Transparent': require('../assets/GiftThumbnails/LiveSocial_Black_Tiger_Transparent.png'),
  'LiveSocial_Cosmic_Kingdom_Transparent': require('../assets/GiftThumbnails/LiveSocial_Cosmic_Kingdom_Transparent.png'),
  'LiveSocial_Luxury_Yacht_Transparent': require('../assets/GiftThumbnails/LiveSocial_Luxury_Yacht_Transparent.png'),
  'LiveSocial_Jungle_Kingdom_Transparent': require('../assets/GiftThumbnails/LiveSocial_Jungle_Kingdom_Transparent.png'),
  'LiveSocial_Royal_Car_Transparent': require('../assets/GiftThumbnails/LiveSocial_Royal_Car_Transparent.png'),
  'LiveSocial_Desert_Falcon_Transparent': require('../assets/royal-falcon-v2-thumbnail.png'),
  'LiveSocial_Space_Shuttle_Transparent': require('../assets/GiftThumbnails/LiveSocial_Space_Shuttle_Transparent.png'),
  'LiveSocial_Kitten_Leopard_Transparent': require('../assets/GiftThumbnails/LiveSocial_Kitten_Leopard_Transparent.png'),
  'LiveSocial_Astronaut_Rocket_Transparent': require('../assets/GiftThumbnails/LiveSocial_Astronaut_Rocket_Transparent.png'),
  'LiveSocial_Dolphin_Transparent': require('../assets/cosmic-whale-thumbnail.png'),
  'LiveSocial_Falcon_Transparent': require('../assets/thunder-eagle-thumbnail.png'),
  'LiveSocial_Luxury_Jets_Transparent': require('../assets/sky-airshow-thumbnail.png'),
  'LiveSocial_Cheetah_SinglePlay_Test': require('../assets/cheetah-v2-thumbnail.png'),
  'LiveSocial_Royal_Kitten_Transparent': require('../assets/GiftThumbnails/LiveSocial_Royal_Kitten_Transparent.png'),
  'LiveSocial_Dragon_Transparent': require('../assets/fire-dragon-thumbnail.png'),
  'LiveSocial_Sky_Whale_Transparent': require('../assets/GiftThumbnails/LiveSocial_Sky_Whale_Transparent.png'),
  'LiveSocial_Superbike_Transparent': require('../assets/GiftThumbnails/LiveSocial_Superbike_Transparent.png'),
};

// Stable Metro asset references for replaced gifts, including release builds.
const REPLACEMENT_THUMBNAILS_BY_SOURCE = new Map<any, any>([
  [require('../assets/LiveSocial_Private_Jet_Transparent.gif'), GIFT_THUMBNAILS['LiveSocial_Private_Jet_Transparent']],
  [require('../assets/LiveSocial_Luxury_Jets_Transparent.gif'), GIFT_THUMBNAILS['LiveSocial_Luxury_Jets_Transparent']],
  [require('../assets/popular-crystal-heart.gif'), GIFT_THUMBNAILS['popular-crystal-heart']],
  [require('../assets/popular-money-gun.gif'), GIFT_THUMBNAILS['popular-money-gun']],
  [require('../assets/popular-fireworks.gif'), GIFT_THUMBNAILS['popular-fireworks']],
  [require('../assets/LiveSocial_Dolphin_Transparent.gif'), GIFT_THUMBNAILS['LiveSocial_Dolphin_Transparent']],
  [require('../assets/LiveSocial_Falcon_Transparent.gif'), GIFT_THUMBNAILS['LiveSocial_Falcon_Transparent']],
  [require('../assets/Supercar-Transparent-Test.gif'), GIFT_THUMBNAILS['Supercar-Transparent-Test']],
  [require('../assets/LiveSocial_Wolf_Moon_Transparent.gif'), GIFT_THUMBNAILS['LiveSocial_Wolf_Moon_Transparent']],
  [require('../assets/LiveSocial_Lion_NoGreenHalo_16x9.gif'), GIFT_THUMBNAILS['LiveSocial_Lion_NoGreenHalo_16x9']],
  [require('../assets/LiveSocial_Desert_Falcon_Transparent.gif'), GIFT_THUMBNAILS['LiveSocial_Desert_Falcon_Transparent']],
  [require('../assets/LiveSocial_Cheetah_SinglePlay_Test.gif'), GIFT_THUMBNAILS['LiveSocial_Cheetah_SinglePlay_Test']],
  [require('../assets/LiveSocial_Dragon_Transparent.gif'), GIFT_THUMBNAILS['LiveSocial_Dragon_Transparent']],
]);

export function getGiftThumbnailSource(source: any): any {
  if (!source) return null;
  const replacement = REPLACEMENT_THUMBNAILS_BY_SOURCE.get(source);
  if (replacement != null) return replacement;

  const uri = Image.resolveAssetSource(source)?.uri;
  const filename = uri?.split('/').pop()?.split('?')[0];
  const name = filename?.replace(/\.gif$/i, '') ?? '';

  return GIFT_THUMBNAILS[name] ?? source;
}