import type { Rng } from '../rng';
import type { Gender } from '../types';

/**
 * Names for people in the business. First and last names come from the same part of the world, except for the many people whose
 * families moved. All of them are ordinary names put together for the game, and none is meant to be anybody.
 */
interface Pool { f: string[]; m: string[]; last: string[] }
const pool = (f: string, m: string, last: string): Pool => ({ f: f.split(' '), m: m.split(' '), last: last.split(' ') });
const POOLS = {
  english: pool(
    'Abigail Alice Amelia Annabel April Audrey Bethany Bridget Brooke Caroline Carly Charlotte Claire Daisy Eleanor Elise Emily Erin Eve Faye Georgia Gemma Hannah Harriet Heather Holly Imogen Isabel Jane Jenna Joanna Josephine Kate Kelsey Kerry Laura Lauren Leah Lorna Lucy Lydia Maeve Megan Miriam Molly Naomi Natalie Niamh Nicole Paige Phoebe Rachel Rebecca Robin Rosalind Ruth Sarah Shannon Sian Sophie Stella Tamsin Tara Tessa Vanessa Zoe',
    'Aaron Adam Alec Andrew Angus Anthony Ben Brendan Callum Cameron Charlie Colin Connor Craig Daniel Declan Dominic Duncan Edward Elliot Ewan Finn Garrett George Gordon Graham Harris Henry Ian Isaac Jacob Joel Jonah Keith Kieran Lewis Liam Luke Malcolm Martin Miles Nathan Neil Nicholas Oliver Owen Patrick Philip Reece Richard Ross Rory Samuel Scott Sean Simon Spencer Stephen Stuart Theodore Toby Tristan Victor Warren Wesley',
    'Abbott Alcott Atwood Aldridge Archer Ashworth Barlow Blackwood Bradshaw Brannigan Brennan Briggs Calloway Carmody Chadwick Coburn Connolly Corrigan Crane Dalton Delaney Donnelly Dunmore Ellery Fenwick Forsyth Garrison Gibbs Goodwin Halloran Harding Hartley Hathaway Hollis Holloway Hutton Ingram Jarvis Kearney Kendrick Kilbride Lancaster Langley Lockhart Macready Mallory Mercer Merrick Mullins Nolan Northcott Osborne Pemberton Prescott Quinlan Radford Redmond Rowland Rutledge Sadler Sinclair Stafford Sutton Tanner Thornbury Tierney Wakefield Warwick Weston Whitlock Winslow Wyndham Yardley'),
  african: pool(
    'Abena Adaeze Akosua Ama Amara Chiamaka Efua Folake Imani Ifeoma Kemi Makena Naledi Ngozi Nia Nomsa Simone Temi Thandi Wanjiru Yewande Zainab Zuri',
    'Ayodele Chidi Emeka Femi Ikenna Jabari Kofi Kwabena Kwame Lamar Mandla Marcus Obinna Olamide Sekou Sipho Tendai Terrence Tunde Uche Winston Zuberi',
    'Achebe Adeyemi Adjei Afolabi Agyeman Asante Balogun Boateng Coleman Diallo Eze Gaines Kamara Kariuki Mahlangu Mensah Nkosi Nwosu Obuya Ochieng Okafor Oyelaran Quarshie Sesay Tolbert Toure Whitfield'),
  hispanic: pool(
    'Alejandra Ana Beatriz Camila Carolina Daniela Elena Gabriela Ines Isabela Julieta Leticia Lourdes Lucia Marisol Mariana Paloma Paula Renata Rocio Soledad Valentina Ximena Yolanda',
    'Alejandro Andres Bruno Caio Cesar Diego Emilio Esteban Felipe Fernando Hector Ignacio Javier Joaquin Leandro Lorenzo Marco Mateo Nicolas Rafael Raul Rodrigo Santiago Thiago Tomas',
    'Aguilar Alcaraz Almeida Arroyo Barrios Bastos Cardoso Castellanos Cortez Delgado Espinosa Ferreira Figueroa Fuentes Guerrero Ibarra Lozano Machado Maldonado Miranda Navarrete Paredes Quintero Rezende Salazar Sandoval Teixeira Trujillo Valdez Velasco Villanueva Zamora'),
  southasian: pool(
    'Aditi Ananya Anjali Devika Farah Geeta Isha Kavya Lakshmi Leela Meera Nandini Nila Pooja Priya Rukhsana Saanvi Shalini Sunita Tara Uma Zara',
    'Aditya Amit Arjun Asif Dev Farhan Harish Imran Kabir Karthik Manish Naveen Nikhil Omar Pranav Rahul Ravi Rohan Sameer Sanjay Suresh Tariq Vikram Vivek',
    'Bajwa Banerjee Bhandari Chakrabarti Chaudhry Desai Dhillon Fernando Ganguly Iyer Joshi Kulkarni Malik Mehta Mirza Nair Pillai Qureshi Rajan Sethi Siddiqui Sundaram Venkataraman'),
  japanese: pool('Aiko Akemi Ayumi Emi Hana Haruka Kaori Keiko Mariko Megumi Michiko Naoko Rei Sachiko Yui Yuna', 'Akira Daichi Haruto Hideo Hiroshi Jiro Kaito Kazuo Kenji Makoto Naoki Osamu Ren Shinji Takeshi Yuto', 'Fujita Hirano Kondo Hayashi Imanishi Inoue Ishikawa Matsuda Mori Moriyama Nakagawa Nishimura Okada Shimizu Takahara Tanabe Uchida Yamazaki'),
  korean: pool('Bo-ra Eun-ji Ga-eun Hye-jin Ji-woo Min-seo Seo-yeon So-hee Su-bin Ye-jin Yoon-ah', 'Dae-hyun Dong-wook Hyun-woo Jae-won Joon-ho Min-jun Seung-ho Sung-min Tae-yang Woo-jin Young-ho', 'Baek Bae Gong Bang Hwang Jang Kang Kwon Lim Moon Noh Oh Seo Shin Yoon'),
  chinese: pool('Ai-ling Fang Hui-min Jia Lan Lin Mei Meng Qing Shu-fen Wen Xiu Yan Ying Yue', 'Bo Chen-wei Guo Hao Jian Jun Kang Lei Ming Peng Tao Wei Xiang Yi-fan Zhen', 'Cai Cheng Dong Feng Chang Deng Fang Gao Guo Lau Liang Luo Ma Ng Shen Sun Tan Wen Xu Yeung Zeng Zhou Zhu'),
  french: pool('Adele Amelie Anais Aurelie Camille Celeste Chloe Clemence Colette Coralie Delphine Elodie Fleur Helene Juliette Lea Manon Margaux Mathilde Odette Sabine Solene Sylvie', 'Alain Antoine Bastien Benoit Cedric Damien Etienne Fabrice Florian Gaspard Henri Julien Laurent Luc Marcel Mathieu Olivier Pascal Philippe Remy Thibault Yannick', 'Arceneaux Beaumont Blanchet Chevalier Delacourt Desrosiers Dubois Duquesne Fontaine Garnier Girard Laforge Lambert Lefevre Marchand Mercier Moreau Pelletier Renaud Thibodeaux Valcourt Vidal'),
  german: pool('Anke Annika Bettina Franziska Greta Heidi Ilse Johanna Katrin Lena Lotte Marlene Petra Sabine Ulrike', 'Anselm Dieter Florian Gregor Jannik Jonas Jurgen Klaus Lukas Matthias Moritz Oskar Rainer Stefan Tobias Ulrich', 'Achterberg Bauer Brandt Engel Falk Goldfarb Hartmann Heidenreich Kessler Kramer Lindemann Pfeffer Reinholt Richter Rosenthal Seidel Steiner Vandermeer Winkler'),
  nordic: pool('Annika Astrid Britta Edda Elin Frida Ingrid Kaisa Karin Linnea Maren Pernille Sanna Signe Siri Solveig Tuva', 'Anders Bjorn Eero Einar Erik Gustav Henrik Jens Kristian Lars Magnus Mikkel Nils Olav Rasmus Soren Stellan Viggo', 'Almqvist Berglund Dahl Ekstrom Engstrom Halvorsen Holmberg Ivarsson Karlsen Kvist Lindqvist Lund Nygaard Nyberg Sandberg Solberg Torvald Virtanen Westergaard'),
  slavic: pool('Alina Anya Daria Dunya Halina Irina Jelena Katarzyna Ludmila Magda Milena Mirela Nadia Oksana Olga Petra Tatiana Vesna Zofia', 'Adrian Aleksander Boris Bogdan Danilo Dimitri Filip Ilya Ivo Jakub Kazimir Milan Miroslav Nikola Pavel Roman Sergei Tomasz Vadim', 'Baran Dragomir Horvat Jankowski Kovac Kowalczyk Kozlov Marek Mazur Novak Orlov Pavlic Petrov Popescu Sokol Vrana Zeman Stanek Volkov Wrobel Zielinski'),
  italian: pool('Alessia Bianca Carla Chiara Donatella Elisa Federica Francesca Ginevra Lucia Martina Paola Raffaella Serena Silvia Teresa', 'Aldo Carlo Dario Enzo Fabio Franco Giorgio Leonardo Luca Marcello Matteo Nico Paolo Pietro Salvatore Umberto', 'Amato Barone Bellini Caruso Castellani Colombo Conti Costa DeLuca Ferrante Lombardi Marchetti Moretti Pagano Ricci Romano Santangelo Vitale'),
  mideast: pool('Amira Dalia Farida Jamila Laleh Layla Leila Maryam Nasrin Noor Rania Roya Salma Samira Shirin Yasmin', 'Amir Bilal Cyrus Darius Elias Faris Hassan Idris Kamal Karim Khalil Malik Nabil Rami Reza Samir Tariq Yusuf Zaid', 'Abadi Darwish Farahani Ghorbani Haddad Hakimi Jabari Karimov Kashani Khoury Mansour Nasser Rahimi Rostami Saleh Shirazi Sayegh Tehrani Yildiz Zaman'),
};
type PoolId = keyof typeof POOLS;
/** Where people from each part of the world tend to come from. Every region has all kinds of families in it. */
const MIX: Record<string, Partial<Record<PoolId, number>>> = {
  na: { english: 46, african: 13, hispanic: 14, southasian: 5, korean: 3, chinese: 4, japanese: 2, italian: 4, german: 3, slavic: 3, french: 2, mideast: 3, nordic: 1 },
  eu: { english: 26, french: 16, german: 13, nordic: 12, slavic: 13, italian: 11, hispanic: 5, african: 4, southasian: 4, mideast: 3 },
  ea: { japanese: 34, korean: 30, chinese: 34, english: 2 },
  sa: { southasian: 94, english: 3, mideast: 3 },
  la: { hispanic: 88, italian: 5, japanese: 2, german: 2, african: 3 },
  ot: { african: 30, mideast: 32, english: 24, southasian: 6, chinese: 5, french: 3 },
};
/** Pairings that belong to a well-known person, or read like a joke. */
const TAKEN = new Set(['Diego Costa', 'Elena Ferrante', 'Franco Moretti', 'Matteo Ricci', 'Charlie Mullins', 'Robin Gibbs']);

export function personName(rng: Rng, gender: Gender, used: Record<string, 1>, region = 'na'): string {
  const mix = Object.entries(MIX[region] ?? MIX.na!) as [PoolId, number][];
  const pick = () => POOLS[rng.weighted(mix, ([, w]) => w)[0]];
  for (let i = 0; i < 60; i++) {
    const own = pick();
    // Some people have a name from each side of the family.
    const other = rng.chance(region === 'na' ? 0.12 : 0.05) ? pick() : own;
    const name = `${rng.pick(gender === 'f' ? own.f : own.m)} ${rng.pick(other.last)}`;
    if (used[name] || TAKEN.has(name)) continue;
    used[name] = 1;
    return name;
  }
  const own = pick();
  let name = '';
  do name = `${rng.pick(gender === 'f' ? own.f : own.m)} ${rng.pick(own.last)}-${rng.pick(own.last)}`; while (used[name]);
  used[name] = 1;
  return name;
}

const CF = `Ada Alice Amina Anna Bea Billie Carmen Clara Cleo Dana Dot Edie Ellen Esther Fay Frankie Grace Hana Hazel Holly Ida Imani Iris Jo Joan Kit Lena Leila Lily Lou Lucy Maggie Mara Marta Maya Mei Nell Nina Noor Nora Olive Pearl Penny Priya Rosa Ruby Ruth Sadie Sally Sofia Tess Vera Wanda Willa Wren Yuki Zora`.split(' ');
const CM = `Abe Al Amir Amos Andre Ben Bo Cal Carlo Curtis Dan Dev Dex Eddie Eli Felix Frank Gabe Gus Hank Harry Hugo Ike Ivan Jack Jed Joe Kenji Kofi Len Leo Luca Mac Marcus Mateo Max Milo Ned Nico Omar Otto Pete Ravi Ray Rex Sam Sid Teddy Theo Tom Tony Vic Walt Will Yusuf`.split(' ');
const CL = `Abbott Adler Ahmed Alvarez Ashby Barrow Bauer Bell Benson Bishop Boone Brandt Carver Chen Cole Conway Cross Dalton Dane Delgado Doyle Farrow Finch Flint Foster Fuentes Gale Garcia Grant Gray Hammond Hart Hayes Ito Jensen Kane Keller Khan Kim Lake Lane Larsen Lowe Malone Mercer Moreno Morgan Nash Novak Okafor Osei Park Pike Porter Pryce Quinn Ramos Reyes Rhodes Rossi Rourke Sato Shah Shaw Singh Sloane Stone Sutter Tate Thorne Tran Vance Vaughn Vega Voss West Wilde Winter Wolfe Wu York Zhao`.split(' ');
export function characterName(rng: Rng, gender: Gender | 'any', surname?: string): string {
  const g = gender === 'any' ? (rng.chance(0.5) ? 'f' : 'm') : gender;
  return `${rng.pick(g === 'f' ? CF : CM)} ${surname ?? rng.pick(CL)}`;
}
export const surnameOf = (name: string) => name.split(' ').slice(1).join(' ');

const STUDIO_A = `Alder Beacon Bluebird Cinder Copperline Driftwood Ember Falcon Foxglove Gilded Harvest Ironbark Juniper Kingfisher Lodestar Moonrise Nightjar Oxbow Palisade Quarry Saltmarsh Tamarind Umbra Vantage Wildflower Yonder Zenith`.split(' ');
const STUDIO_B = ['Pictures', 'Films', 'Entertainment', 'Studios', 'Film Company', 'Features', 'Cinema', 'Productions'];
export const studioName = (rng: Rng, used: Record<string, 1>) => {
  for (;;) {
    const a = rng.pick(STUDIO_A);
    if (used['§' + a]) {
      if (Object.keys(used).filter((k) => k.startsWith('§')).length >= STUDIO_A.length) return `${a} & ${rng.pick(POOLS.english.last)} ${rng.pick(STUDIO_B)}`;
      continue;
    }
    used['§' + a] = 1;
    return `${a} ${rng.pick(STUDIO_B)}`;
  }
};
