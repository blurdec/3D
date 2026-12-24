/* The photos on the cards. art/animals.py sculpts the animals and takes the pictures. */
import type { Species } from '../card';
import bear from './animals/bear.webp';
import cat from './animals/cat.webp';
import dog from './animals/dog.webp';
import fox from './animals/fox.webp';
import panda from './animals/panda.webp';
import rabbit from './animals/rabbit.webp';

export const PHOTOS: Record<Species, string> = { cat, dog, rabbit, bear, fox, panda };
