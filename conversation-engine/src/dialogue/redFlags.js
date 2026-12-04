/**
 * Emergency-pattern symptom rules.
 * Requires true co-occurrence of symptoms (e.g. chest pain AND dyspnea)
 * to avoid false positive alarms on normal complaints.
 */
const RULES = [
  {
    id: 'chest_pain_with_dyspnea',
    groupA: ['chest pain', 'chest tight', 'chest tightness', 'pressure in chest', 'squeezing my chest', 'seene mein dard', 'நெஞ்சு வலி'],
    groupB: ['breathless', 'shortness of breath', 'difficulty breathing', 'struggling to breathe', "can't catch my breath", "cannot catch my breath", 'saans lene mein takleef', 'மூச்சுத்திணறல்'],
    keywords: [
      'chest pain',
      'chest tight',
      'pressure in chest',
      'squeezing my chest',
      'breathless',
      'shortness of breath',
      'difficulty breathing',
      'struggling to breathe',
    ],
    minMatches: 2,
    severity: 'critical',
  },
  {
    id: 'possible_stroke',
    keywords: ['face drooping', 'slurred speech', 'one side weak', 'sudden weakness', "can't move one side"],
    minMatches: 1,
    severity: 'critical',
  },
  {
    id: 'severe_abdominal_pain',
    groupA: ['abdominal pain', 'severe stomach pain', 'pet mein tez dard', 'வயிற்று வலி'],
    groupB: ['vomiting blood', 'blood in vomit', 'blood in stool', 'severe vomiting'],
    keywords: ['vomiting blood', 'blood in vomit', 'blood in stool'],
    minMatches: 1,
    severity: 'urgent',
  },
  {
    id: 'high_fever_with_confusion',
    groupA: ['high fever', 'fever 103', 'fever 104', 'tez bukhar', 'அதிக காய்ச்சல்'],
    groupB: ['confusion', 'disoriented', 'not making sense', 'unconscious'],
    keywords: ['high fever', 'confusion', 'disoriented', 'not making sense'],
    minMatches: 2,
    severity: 'urgent',
  },
];

function matchRule(rule, text) {
  const lower = (text || '').toLowerCase();
  if (rule.groupA && rule.groupB) {
    const matchA = rule.groupA.find((kw) => lower.includes(kw));
    const matchB = rule.groupB.find((kw) => lower.includes(kw));
    if (matchA && matchB) {
      return [matchA, matchB];
    }
    return null;
  }
  const matched = (rule.keywords || []).filter((kw) => lower.includes(kw));
  if (matched.length >= (rule.minMatches || 1)) {
    return matched;
  }
  return null;
}

module.exports = { RULES, matchRule };

