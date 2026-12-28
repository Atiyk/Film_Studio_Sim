import { Back } from '../components/Back';

const PARTS: [string, string[]][] = [
  ['The life of a film', ['Start with an idea, a script someone sends you, or a series you own. A writer turns an idea into a screenplay over two to four months.', 'Set an approved budget to the dollar, hire a director and a cast, pick dates, and greenlight. From that point the money is committed, and only you can approve more.', 'Critics see the finished film first. Distributors bid after that. You can sell the film, release it yourself, or do both in different territories.', 'Audience ratings arrive when it opens. Theatres pay out over the run, and home release pays for years afterwards.']],
  ['Where the money goes', ['The box office gross is not yours. Theatres keep roughly half. A distributor takes a fee and gets its marketing back before you see more than your guarantee.', 'A guarantee is paid once and kept whatever happens. A lower fee matters only if the film does well.', 'Investors share the cost and the income. Useful when you are small. Expensive on a hit.']],
  ['People', ['Fame sells tickets. Skill makes a good film. They are separate, and unknown actors with real ability are cheap.', 'Role fit counts genre, age, charisma and range for that part, so the best actor for one role may be wrong for another.', 'You get three offers. Each refusal raises the price. After the third, talks are over for that film.', 'Nobody can shoot two films at once. If another production runs late, your shoot may have to wait or recast.']],
  ['Release', ['Awareness is how many people have heard of the film. Interest is how many of those want to go. Money buys the first and mostly not the second.', 'Selling the film as something it is not raises interest and lowers the audience score.', 'Holiday weeks have bigger crowds and bigger rivals. Look for a week where few films want your audience.', 'Theatres share a fixed number of screens. They keep films that fill seats and drop films that do not.']],
  ['Reading the market', ['The demand index starts at 100 for an average film with nobody else making the same thing. It moves slowly, and differs by region.', 'Too many films of a kind tire the audience for months. Films with the same genre and theme compete with each other most.', 'Look for pairs with a high index and little on the way. By the time everyone sees the opening, it is closing.']],
  ['Series and partners', ['Start a series from any film of yours that has opened, then lay out the chapters ahead. Characters, their fates and their actors carry over.', 'First-look, multi-picture and exclusive agreements hold on to people while they are affordable. All of them cost money whether or not you use them.', 'Stories, projects and whole series can be bought and sold.']],
  ['Getting through the early years', ['Contained horror, thrillers, comedies and dramas can earn their money back at $1M to $3M.', 'Keep enough cash for the next film. Receipts take months to arrive.', 'Let staff handle casting, sets or releases on any film page when you have several running at once. They follow the same rules you do.']],
];
export const Help = () => (
  <>
    <Back to="studio" title="How the business works" />
    <div className="stack s28 prose">
      {PARTS.map(([t, l]) => <section key={t} className="stack s8"><h2>{t}</h2>{l.map((x) => <p key={x}>{x}</p>)}</section>)}
    </div>
  </>
);
