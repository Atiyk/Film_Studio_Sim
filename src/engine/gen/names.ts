import type { Rng } from '../rng';
import type { Gender } from '../types';

const F = `Adaeze Aiko Alba Amara Anneke Anoush Astrid Aurelie Beatriz Bettina Bianca Brigid Calla Camila Carys Celeste Chiara Clementine Coralie Dalia Delphine Devika Dunya Edda Elif Eloise Esme Eun-ji Farida Fenna Fleur Freya Genevieve Gia Greta Hana Harriet Helene Ilse Imani Inés Ingrid Iolanthe Isolde Ivy Jamila Joelle Josefa June Kaia Kavya Keiko Lark Leila Leonie Linnea Lourdes Lucinda Mabel Maeve Maren Marisol Mathilde Mei Meera Mina Mirela Nadia Naledi Neve Nima Nkechi Noor Odette Ondine Oriana Paloma Pernille Petra Philippa Priya Quinn Ramona Renata Rosalind Roya Ruth Sabine Sanaa Saoirse Selma Shirin Signe Simone Sofia Soledad Sunniva Tamsin Tatum Thandi Tova Ursula Vera Vesna Wilhelmina Xiomara Yara Yasmin Yuna Zadie Zofia Zora`.split(' ');
const M = `Abel Adrian Akira Alasdair Ambrose Anders Anselm Arjun Arlo Asher Augustin Basil Bastien Bram Caleb Callum Casper Cassius Cedric Ciaran Conrad Cormac Cyrus Dae-hyun Damian Dashiell Declan Desmond Dimitri Dov Edmund Eero Elias Emeka Emil Enzo Esteban Ezra Farid Felix Finnian Florian Gideon Giorgio Gustav Hamish Hassan Hector Henrik Hiroshi Hugo Idris Ignacio Ilya Imran Isaac Ivo Jasper Joaquin Jonas Jules Kaito Kamal Kofi Kwame Lachlan Lars Leander Lionel Lorcan Lucian Magnus Malachi Marcel Mateo Matthias Milan Mordecai Nikhil Obi Olamide Orson Oskar Otis Pascal Percy Rafael Rainer Ravi Remy Rohan Roman Rufus Sanjay Santiago Sekou Silas Soren Stellan Sung-min Tariq Teodor Tobias Tomasz Ulrich Umberto Vaughn Viggo Vikram Wendell Yannick Yusuf Zane Zubin`.split(' ');
const L = `Abernathy Achterberg Adeyemi Alcaraz Almqvist Amory Anand Arceneaux Ashdown Asante Bajwa Balogun Barrowman Bellweather Benbow Bergstrand Bhandari Birtwhistle Blackwood Bracegirdle Brannigan Calloway Carmody Castellane Cavanaugh Chakrabarti Chidozie Clavering Colquhoun Corrigan Cortázar Crane Dalgaard Darrow Delacourt Desrosiers Dhillon Dragomir Duquesne Eastlake Echeverría Ekström Ellery Engström Espinar Fairweather Fennimore Ferrante Fitzalan Fontaine Forsythe Fujimori Gallowglass Garrowby Ghorbani Goldfarb Gravenor Guerreiro Haddad Halloran Harcourt Hartigan Hathersage Hawthorn Heidenreich Hollenbeck Holloway Iyer Ibarra Imanishi Ivarsson Jabari Jarnefelt Kallas Karimov Kashani Kestrel Kilbride Kingsolver Kowalczyk Laforge Lancaster Langridge Larkspur Lindqvist Locklear Lyndhurst Macready Mahlangu Marchetti Marlowe Mbeki Meriwether Mirza Montclair Moriyama Nakagawa Navarrete Nightingale Northcott Nwosu Obuya Okonjo Oleander Oyelaran Pallister Pemberton Pettigrew Pfeffer Popescu Quarshie Quillfeather Radcliffe-Moss Rahimi Ravenscroft Redfern Reinholt Rosenthal Rousseau Rutledge Sandoval Santangelo Satterfield Seo Shackleford Shirazi Silverthorne Sinclair-Obi Sokolova Somerset Stavros Steenkamp Sundaram Szabo Takahara Tennant-Rao Thackeray Thibodeaux Thornbury Tillinghast Torvald Tremaine Trujillo Underhill Uchida Valcourt Vandermeer Vasquez-Lund Velasco Venkataraman Vidal Villanueva Voss Wainwright Wakefield Westergaard Whitlock Winterbourne Wolfhart Wyndham Yamazaki Yildiz Zabriskie Zamora Zielinski`.split(' ');

export function personName(rng: Rng, gender: Gender, used: Record<string, 1>): string {
  for (let i = 0; i < 40; i++) {
    const name = `${rng.pick(gender === 'f' ? F : M)} ${rng.pick(L)}`;
    if (!used[name]) {
      used[name] = 1;
      return name;
    }
  }
  const name = `${rng.pick(gender === 'f' ? F : M)} ${rng.pick(L)}-${rng.pick(L)}`;
  used[name] = 1;
  return name;
}

const CF = `Ada Alice Anna Billie Carmen Clara Cleo Dot Edie Ellen Esther Fay Frankie Grace Hazel Holly Ida Iris Jo Kit Lena Lily Lou Maggie Mara Marta Maya Nell Nina Nora Olive Pearl Rosa Ruby Sadie Sally Tess Vee Willa Wren`.split(' ');
const CM = `Abe Al Amos Ben Bo Cal Carlo Dan Dex Eddie Eli Frank Gabe Gus Hank Harry Ike Jack Jed Joe Leo Len Luca Mac Max Milo Ned Nico Omar Otto Pete Ray Rex Sam Sid Teddy Theo Tom Vic Walt`.split(' ');
const CL = `Ashby Barrow Bell Bishop Boone Carver Castle Cole Cross Dane Delgado Doyle Drake Farrow Finch Flint Frost Gale Gray Hale Hart Holt Hayes Kane Keller Lake Lane Locke Malone March Mercer Moon Moreno North Okafor Page Park Pike Quill Reyes Rhodes Rourke Sato Shaw Sloane Stone Thorne Vance Vega Vale Voss Ward West Wilde Winter Wolfe York Zhao`.split(' ');
export function characterName(rng: Rng, gender: Gender | 'any', surname?: string): string {
  const g = gender === 'any' ? (rng.chance(0.5) ? 'f' : 'm') : gender;
  return `${rng.pick(g === 'f' ? CF : CM)} ${surname ?? rng.pick(CL)}`;
}
export const surnameOf = (name: string) => name.split(' ').slice(1).join(' ');

const STUDIO_A = `Alder Beacon Bluebird Cinder Copperline Driftwood Ember Falcon Foxglove Gilded Harvest Ironbark Juniper Kingfisher Lodestar Moonrise Nightjar Oxbow Palisade Quarry Redwood Saltmarsh Tamarind Umbra Vantage Wildflower Yonder Zenith`.split(' ');
const STUDIO_B = ['Pictures', 'Films', 'Entertainment', 'Studios', 'Film Company', 'Features', 'Cinema', 'Productions'];
export const studioName = (rng: Rng, used: Record<string, 1>) => {
  for (;;) {
    const a = rng.pick(STUDIO_A);
    if (used['§' + a]) {
      if (Object.keys(used).filter((k) => k.startsWith('§')).length >= STUDIO_A.length) return `${a} & ${rng.pick(L)} ${rng.pick(STUDIO_B)}`;
      continue;
    }
    used['§' + a] = 1;
    return `${a} ${rng.pick(STUDIO_B)}`;
  }
};
