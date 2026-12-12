// English versions of the partnership agreement templates (same structure as modeles-protocole.js).
// "Article N – Title" lines open an article, "- " lines are list items, blank lines separate paragraphs.
// To be reviewed by a lawyer before first use. The French version prevails in case of dispute (stated in the final article).

export const MODELES_EN = {
  entreprise: 'Corporate client (negotiated rates, short and long-term rental)',
  apporteur: 'Business referrer (hotel, travel agency, event organiser)',
  proprietaire: 'Vehicle owner (vehicles placed under management)',
};

const dateLongue = (iso) => (iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : 'the date of signature');
const mois = (n) => `${n} month${n > 1 ? 's' : ''}`;

function parties(e, p) {
  const ident = (x) => [x.rccm && `RCCM ${x.rccm}`, x.nif && `Tax ID (NIF) ${x.nif}`].filter(Boolean).join(', ');
  return `Between the undersigned:

${e.raisonSociale}, a vehicle rental company with its registered office at ${e.adresse}${ident(e) ? ` (${ident(e)})` : ''}, represented by ${e.representant}, ${e.fonction}, hereinafter referred to as "allbusiness224",

of the one part,

and

${p.raisonSociale}${p.adresse ? `, located at ${p.adresse}` : ''}${ident(p) ? ` (${ident(p)})` : ''}, represented by ${p.representant}${p.fonction ? `, ${p.fonction}` : ''}, hereinafter referred to as "the Partner",

of the other part,

hereinafter together "the Parties".`;
}

const FIN = (c, n) => `Article ${n} – Term and termination
This agreement takes effect on ${dateLongue(c.dateEffet)} for a period of ${mois(c.dureeMois)}. It is tacitly renewed for successive periods of the same length, unless terminated by either Party with one (1) month's written notice (letter, e-mail or message with acknowledgement of receipt).

In the event of a serious breach by either Party of its obligations, the other Party may terminate the agreement automatically fifteen (15) days after a formal notice that has remained without effect. Rentals in progress on the termination date remain governed by this agreement until they end.

Article ${n + 1} – Confidentiality
The Parties undertake to keep confidential the financial terms of this agreement and the commercial information exchanged for its performance, throughout its term and for two (2) years after it ends.

Article ${n + 2} – Governing law and disputes
This agreement is governed by the laws of the Republic of Guinea. The Parties shall endeavour to settle amicably any dispute relating to its interpretation or performance. Failing agreement within thirty (30) days, the dispute shall be brought before the competent courts of Conakry. This agreement is drawn up in English; a French version may be provided on request.${c.conditionsParticulieres ? `

Article ${n + 3} – Special conditions
${c.conditionsParticulieres}` : ''}`;

export const MODELES_TEXTE_EN = {
  entreprise: (e, p, c) => ({
    objet: `Partnership agreement – vehicle rental at preferential rates for ${p.raisonSociale}`,
    contenu: `${parties(e, p)}

Article 1 – Purpose
The purpose of this agreement is to set out the conditions under which allbusiness224 provides the Partner, its managers, employees, consultants and guests with rental vehicles (city cars, saloons, SUVs, pick-ups, 4x4s, minibuses), with or without a driver, in Conakry and throughout the territory of Guinea.

Article 2 – Rates
The Partner benefits from a ${c.remisePct}% discount on allbusiness224's current public rates, which may be combined with the long-term discounts (−5% from 4 days, −10% from 7 days, −15% from 14 days, −20% from 30 days).${c.vehicules ? `

The Partner anticipates a need for approximately ${c.vehicules} vehicle(s). For continuous provision of more than three (3) months, a specific monthly rate card may be agreed by amendment.` : ''}

Prices are stated in Guinean francs (GNF), all taxes included. Fuel, tolls and any fines remain payable by the Partner.

Article 3 – Bookings
Bookings are made by the Partner's authorised persons by telephone, WhatsApp, e-mail or on the allbusiness224 website, at least twenty-four (24) hours in advance, except in emergencies. allbusiness224 confirms each booking in writing (SMS or e-mail).

The Partner provides allbusiness224 with the list of persons authorised to make bookings and keeps it up to date.

Article 4 – Invoicing and payment
allbusiness224 sends the Partner an invoice at the end of each rental or, for long-term rentals, a monthly invoice. Invoices are payable within ${c.delaiPaiement} days of receipt, by bank transfer, Orange Money, MTN Mobile Money or at the counter.

In the event of late payment, allbusiness224 may suspend new rentals until the amounts due have been paid.

Article 5 – Obligations of allbusiness224
allbusiness224 undertakes to:
- provide vehicles in good working order, serviced, insured and with a valid roadworthiness certificate;
- replace as soon as possible any vehicle immobilised by a breakdown not attributable to the Partner;
- provide, on request, experienced drivers who know Conakry and the roads of the interior of the country;
- provide assistance reachable by telephone and WhatsApp throughout the rentals.

Article 6 – Obligations of the Partner
The Partner undertakes to:
- have the vehicles driven only by holders of a valid driving licence who meet allbusiness224's age and licence-seniority requirements;
- comply with allbusiness224's general rental conditions, which apply to everything not provided for in this agreement;
- report any accident, breakdown or damage without delay;
- return the vehicles in the condition in which they were handed over, with the same fuel level.

Article 7 – Insurance and liability
The vehicles are covered by allbusiness224's third-party liability insurance. Damage not covered, the excess and damage resulting from gross negligence (driving under the influence of alcohol, unauthorised driver, leaving the agreed area) remain payable by the Partner, unless the full protection option has been taken out.

${FIN(c, 8)}`,
  }),

  apporteur: (e, p, c) => ({
    objet: `Partnership agreement – business referral between allbusiness224 and ${p.raisonSociale}`,
    contenu: `${parties(e, p)}

Article 1 – Purpose
The purpose of this agreement is to set out the conditions under which the Partner recommends allbusiness224's vehicle rental services to its clients, guests, travellers or participants, and the remuneration due to it in return.

Article 2 – Obligations of the Partner
The Partner undertakes to:
- introduce allbusiness224 to its clientele and distribute the communication materials provided to it (brochures, posters, booking link);
- forward its clients' requests to allbusiness224 by telephone, WhatsApp or e-mail, stating its name so that the booking is attributed to it;
- not commit allbusiness224 beyond its published rates and conditions.

Article 3 – Obligations of allbusiness224
allbusiness224 undertakes to:
- give priority to requests forwarded by the Partner and confirm each booking in writing;
- offer the Partner's clients a welcome and conditions at least equivalent to those of its direct clientele;
- offer, on request, delivery and collection of vehicles at the Partner's address (hotel, office) in Conakry;
- inform the Partner of any change in its rates.

Article 4 – Commission
For each rental completed and paid in full by a client referred by the Partner, allbusiness224 pays the Partner a commission of ${c.commissionPct}% of the amount excluding fuel, additional charges and deposit.

A cancelled or unpaid rental does not give rise to any commission.

Article 5 – Statement and payment of commissions
At the beginning of each month, allbusiness224 sends the Partner a statement of the rentals attributed to it in the previous month. Commissions are paid within ${c.delaiPaiement} days of the statement being sent, by bank transfer or Mobile Money, upon presentation of an invoice or receipt from the Partner.

Article 6 – Independence of the Parties
Each Party acts in its own name and on its own behalf. The Partner is neither an agent nor an employee of allbusiness224 and may not enter into a rental contract on behalf of allbusiness224. The rental contract is concluded directly between allbusiness224 and the client.

${FIN(c, 7)}`,
  }),

  proprietaire: (e, p, c) => ({
    objet: `Partnership agreement – vehicles placed under management by ${p.raisonSociale}`,
    contenu: `${parties(e, p)}

Article 1 – Purpose
The purpose of this agreement is to set out the conditions under which the Partner, owner of vehicles, entrusts ${c.vehicules ? `${c.vehicules} vehicle(s)` : 'one or more vehicles'} to allbusiness224, which offers them for rent to its clientele, with or without a driver. The list of vehicles (make, model, registration, mileage and condition on handover) is set out in an appendix and may be supplemented by amendment.

Article 2 – Handover of the vehicles
The Partner hands over each vehicle with its valid documents: registration certificate, insurance, roadworthiness certificate and, where applicable, transport authorisation. A joint inspection report is drawn up when each vehicle is handed over and returned.

Article 3 – Operation by allbusiness224
allbusiness224 sets the rental rates and manages bookings, client relations, the collection of rents and deposits, and ensures the vehicles are used properly. It may refuse any rental it considers risky.

Article 4 – Revenue sharing
Rental revenue excluding taxes, fuel and additional charges is shared ${c.partageProprietairePct}% to the Partner and ${100 - c.partageProprietairePct}% to allbusiness224, as remuneration for sales management, operation and assistance.

At the beginning of each month, allbusiness224 sends the Partner a detailed statement of the previous month's rentals. The Partner's share is paid within ${c.delaiPaiement} days of the statement being sent.

Article 5 – Maintenance, insurance and costs
Routine maintenance (oil changes, tyres, wear parts) and the renewal of insurance and roadworthiness certificates remain payable by the Partner, unless otherwise agreed. allbusiness224 may advance urgent maintenance costs with the Partner's agreement and deduct them from its share.

Damage caused by a client is covered by the client's deposit and the insurance, in accordance with allbusiness224's general rental conditions. allbusiness224 assists the Partner in dealing with the insurer.

Article 6 – Availability of the vehicles
The Partner may take back a vehicle with fifteen (15) days' notice, except during a rental in progress or already confirmed. allbusiness224 informs the Partner of any immobilisation, breakdown or damage within twenty-four (24) hours.

${FIN(c, 7)}`,
  }),
};
