// News headline rules, kept here so tests can import them. Each Playbill headline that names one
// of our shows gets one kind:
//   joining / leaving / understudy  → the "Cast changes" section
//   interview / show                → the "Show news & interviews" section
// Checked in this order: not news we show → understudies → interviews → leaving → joining → show news.

// Leaving is checked before joining ("final performance" beats "star").
export const LEAVING = /\b(final performance|last performance|play(s|ing)? (his|her|their) (final|last)|depart|exits?\b|exiting|leav(e|es|ing)|farewell|bows? out|final bow)\b/i;
export const JOINING = /\b(join(s|ing)?|will (play|star|lead|headline|return|step|take over|replace)|to (play|star|lead|headline|return|step|take over|replace)|takes? over|step(s|ping)? into|returns? to|returning to|replac(e|es|ing)|new cast|cast set|full cast|casting|cast (is )?announced|will be (played|led)|debut)\b/i;
// Not news we show even though a cast word appears ("Joins The $1 Million Club", grosses, sales).
export const NOT_CAST = /\b(gross(es)?|box office|million club|sells? out|sold out|ticket sales|capacity|attendance)\b/i;
// Understudies and standbys going on: not someone new joining the company.
export const UNDERSTUDY = /\b(understud(y|ies)|standbys?|swings?|alternates?)\b/i;
// Cast and creatives in their own words: Q&As, "X on Why…", "X Talks…", diaries, backstage visits.
export const INTERVIEW = /\b(interview|q ?& ?a|in conversation|talks?\b|opens? up|reflects?|recalls?|shares?|tells|explains?|reveals? (how|why|what)|says|on (why|how|what|playing|being|finding|making|creating|returning|leaving|joining|bringing|his|her|their)\b|in (his|her|their) own words|diary|backstage (with|at)|dressing room|day in the life|how (he|she|they|i) |why (he|she|they|i) |what (it|i) |ask a|meet the|getting to know)\b/i;
// Show news: run changes, ticket programs, special performances, milestones.
export const SHOW_NEWS = /\b(extends?|extension|extended|sets? (new )?closing|closing (date|notice)|to close|will close|closes|final (week|weeks)|delays? .*closing|free (tickets|performances|seats)|donor|philanthrop|initiative|lottery|rush|digital lottery|discount|transfers?|moves? to|new theatre|new theater|relaxed performance|sensory[- ]friendly|asl[- ]interpreted|captioned|audio[- ]described|talkback|special performance|anniversary|milestone|recoups?|recouped|performance count|cast recording|opening night|sets? (opening|dates|broadway)|begins? (performances|previews)|first look|reviews?:?)\b/i;

export const classify = (t) => NOT_CAST.test(t) ? null
  : UNDERSTUDY.test(t) ? "understudy"
  : INTERVIEW.test(t) ? "interview"
  : LEAVING.test(t) ? "leaving"
  : JOINING.test(t) ? "joining"
  : SHOW_NEWS.test(t) ? "show"
  : null;
export const CAST_KINDS = ["joining", "leaving", "understudy"];
export const NEWS_KINDS = ["interview", "show"];
