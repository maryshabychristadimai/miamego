import coffee from '@/assets/gift-coffee-tile.webp.asset.json';
import books from '@/assets/gift-books-tile.webp.asset.json';
import wellness from '@/assets/gift-wellness-tile.webp.asset.json';
import shopping from '@/assets/gift-plants-tile.webp.asset.json';
import music from '@/assets/gift-tech-tile.webp.asset.json';
import { giftNames } from '@/lib/mystery';

const artwork = [shopping, coffee, books, music, wellness];
export function GiftArt({ name }: { name: string }) {
  const index = giftNames.findIndex(value => value === name);
  return <img className="mystery-gift-art" src={(artwork[index] ?? coffee).url} alt="" />;
}