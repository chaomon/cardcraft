import spadeImg from "./assets/suit_spade.png";
import heartImg from "./assets/suit_heart.png";
import clubImg from "./assets/suit_club.png";
import diamondImg from "./assets/suit_diaomond.png";

export const suitShapes = [
  <img key="spades" src={spadeImg} alt="Spades" style={{ width: '1em', height: '1em', verticalAlign: 'middle', pointerEvents: 'none' }} />,
  <img key="hearts" src={heartImg} alt="Hearts" style={{ width: '1em', height: '1em', verticalAlign: 'middle', pointerEvents: 'none' }} />,
  <img key="clubs" src={clubImg} alt="Clubs" style={{ width: '1em', height: '1em', verticalAlign: 'middle', pointerEvents: 'none' }} />,
  <img key="diamonds" src={diamondImg} alt="Diamonds" style={{ width: '1em', height: '1em', verticalAlign: 'middle', pointerEvents: 'none' }} />
];
