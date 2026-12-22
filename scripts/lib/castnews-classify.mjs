// Cast-news headline rules, kept here so tests can import them.
// Headline patterns. Leaving is checked first ("final performance" beats "star").
export const LEAVING = /\b(final performance|last performance|play(s|ing)? (his|her|their) (final|last)|depart|exits?\b|exiting|leav(e|es|ing)|farewell|bows? out|final bow)\b/i;
export const JOINING = /\b(join(s|ing)?|will (play|star|lead|headline|return|step|take over|replace)|to (play|star|lead|headline|return|step|take over|replace)|takes? over|step(s|ping)? into|returns? to|returning to|replac(e|es|ing)|new cast|cast set|full cast|casting|cast (is )?announced|will be (played|led)|debut)\b/i;
// Not a cast change even though a cast word appears ("Joins The $1 Million Club", grosses, sales).
export const NOT_CAST = /\b(gross(es)?|box office|million club|sells? out|sold out|ticket sales|capacity|attendance)\b/i;
// Understudies and standbys going on: not someone new joining the company.
export const UNDERSTUDY = /\b(understud(y|ies)|standbys?|swings?|alternates?)\b/i;
export const classify = (t) => NOT_CAST.test(t) ? null : UNDERSTUDY.test(t) ? "understudy" : LEAVING.test(t) ? "leaving" : JOINING.test(t) ? "joining" : null;
