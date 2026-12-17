export interface LiteraryQuote {
  id: string;
  quote: string;
  author: string;
  theme: 'Bibliophilia' | 'Philanthropy';
}

export const BIBLIOPHILE_PHILANTHROPY_QUOTES: LiteraryQuote[] = [
  {
    id: 'q1',
    quote: '“A library is not a luxury but one of the necessities of life.”',
    author: 'Henry Ward Beecher',
    theme: 'Bibliophilia',
  },
  {
    id: 'q2',
    quote: '“We make a living by what we get, but we make a life by what we give.”',
    author: 'Winston S. Churchill',
    theme: 'Philanthropy',
  },
  {
    id: 'q3',
    quote: '“An investment in knowledge pays the best interest.”',
    author: 'Benjamin Franklin',
    theme: 'Philanthropy',
  },
  {
    id: 'q4',
    quote: '“There is no friend as loyal as a book, nor any gift as enduring as an open door to study.”',
    author: 'GrantDesk Folio · After Ernest Hemingway',
    theme: 'Bibliophilia',
  },
  {
    id: 'q5',
    quote: '“The true meaning of life is to plant trees, under whose shade you do not expect to sit.”',
    author: 'Nelson Henderson',
    theme: 'Philanthropy',
  },
  {
    id: 'q6',
    quote: '“Always read something that will make you look good if you die in the middle of it, and give so scholars may read beside you.”',
    author: 'P. J. O’Rourke · GrantDesk Patronage Note',
    theme: 'Bibliophilia',
  },
  {
    id: 'q7',
    quote: '“Giving does not only precede receiving; it is the very architecture of a learned commonwealth.”',
    author: 'Andrew Carnegie, The Gospel of Wealth Tradition',
    theme: 'Philanthropy',
  },
  {
    id: 'q8',
    quote: '“Books are the quietest and most constant of friends; they are the most accessible and wisest of counselors.”',
    author: 'Charles William Eliot',
    theme: 'Bibliophilia',
  },
];
