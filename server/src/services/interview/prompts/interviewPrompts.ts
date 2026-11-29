export interface CategoryPromptFlow {
  initialGreeting: string;
  keyQuestions: string[];
  suggestedResponses: string[];
}

export const CATEGORY_PROMPT_FLOWS: Record<string, CategoryPromptFlow> = {
  "unpaid-wages": {
    initialGreeting:
      "Hello. I am your NyayaPacket AI intake assistant. I will help you organize the facts of your unpaid salary or employment dispute so an advocate can evaluate it. Could you tell me what role you held, when you joined, and for which months your salary is pending?",
    keyQuestions: [
      "What was your agreed monthly salary, and what is the total unpaid amount owed?",
      "Do you have a written appointment letter, contract, or salary slips from your employer?",
      "Have you formally communicated with HR or management regarding the pending salary (e.g., via email or WhatsApp)? What was their response?",
      "Did you work through a notice period, or were you asked to stop working immediately?",
      "Has your employer issued an experience letter, relieving letter, or Form 16?",
    ],
    suggestedResponses: [
      "I have my appointment letter and bank statements showing missing payments.",
      "My salary was withheld for the last 2 months without any explanation.",
      "I sent multiple follow-up emails to HR but received no response.",
    ],
  },
  "tenant-landlord-disputes": {
    initialGreeting:
      "Hello. I am here to help you document your tenant-landlord dispute. Whether this concerns an unreturned security deposit, eviction threat, or maintenance dispute, let's establish the facts. To start, what was the rented property address, your monthly rent, and the security deposit amount paid?",
    keyQuestions: [
      "Was there a signed rent agreement, and what were the lease start and end dates?",
      "What was the total security deposit amount paid, and did you receive a receipt or pay via UPI/bank transfer?",
      "Did you provide written notice before vacating the property, and on what date did you hand over the keys?",
      "What reason has the landlord given for deducting or withholding your deposit?",
      "Do you have photos, videos, or messages confirming the condition of the house upon vacating?",
    ],
    suggestedResponses: [
      "I have the registered lease agreement and UPI transaction receipts for the deposit.",
      "The landlord is making unfair deductions for normal wear and tear.",
      "I vacated on time after giving 30 days notice as per our agreement.",
    ],
  },
  "consumer-complaints": {
    initialGreeting:
      "Hello. Let's organize the details of your consumer complaint. I will help you record what product or service failed, what damages you suffered, and what resolution you are seeking. What product or service did you purchase, from which seller, and on what date?",
    keyQuestions: [
      "What was the purchase price, and do you have the official tax invoice, bill, or receipt?",
      "What specific defect, deficiency, or misleading claim occurred?",
      "Did the product come with a manufacturer warranty or service guarantee?",
      "When did you first notify customer support, and what ticket number or written response did they provide?",
      "What specific remedy are you seeking (e.g., full refund, product replacement, or compensation)?",
    ],
    suggestedResponses: [
      "I have the purchase invoice and photos of the defective item.",
      "Customer support promised a replacement within 7 days but never delivered.",
      "The seller refused to honor the manufacturer's warranty.",
    ],
  },
  "cyber-fraud-disputes": {
    initialGreeting:
      "Hello. I am here to help you document your cyber fraud or digital scam incident for Cyber Cell and bank dispute action. Could you tell me what kind of unauthorized transaction or online scam occurred, the total amount lost, and the date and time it happened?",
    keyQuestions: [
      "How did the incident happen (e.g., UPI collect request, phishing link, OTP sharing, fake customer care, or card skimming)?",
      "What are the exact UPI transaction IDs, UTR numbers, bank account details, and bank/wallet names involved?",
      "Have you reported the fraud to your bank, on the 1930 helpline, or on cybercrime.gov.in? If so, what is your acknowledgement/complaint number?",
      "Did your bank freeze or lien-mark any account, and have they responded to your dispute?",
      "Do you have screenshots of chats, SMS alerts, call logs, or bank statements showing the unauthorized debits?",
    ],
    suggestedResponses: [
      "I reported the unauthorized UPI debit on 1930 and have the cybercrime acknowledgement number.",
      "I have screenshots of the fraudulent messages and bank SMS alerts.",
      "My bank has not reversed the disputed transaction yet.",
    ],
  },
  "financial-cheque-bounce": {
    initialGreeting:
      "Hello. I will help you organize the facts of your financial recovery or Section 138 NI Act cheque dishonour matter. To begin, what is the total amount owed, what was the underlying transaction (loan, invoice, or deposit), and when was the cheque or payment due?",
    keyQuestions: [
      "What is the cheque number, cheque date, drawer's name, and bank/branch name?",
      "When was the cheque presented, and what reason is stated on the bank Cheque Return Memo (e.g., 'Funds Insufficient', 'Stop Payment')?",
      "Have you sent a formal statutory legal demand notice within 30 days of receiving the return memo?",
      "Do you have a signed loan agreement, promissory note, invoices, or WhatsApp/email acknowledgements of the debt?",
      "Has the drawer made any partial repayment or promised a revised payment date?",
    ],
    suggestedResponses: [
      "I have the original dishonoured cheque and the bank's Cheque Return Memo.",
      "The cheque bounced due to insufficient funds and no payment was made within 15 days.",
      "I have written promissory/WhatsApp acknowledgements of the loan.",
    ],
  },
  "family-matrimonial-disputes": {
    initialGreeting:
      "Hello. I am here to help you calmly organize the timeline and supporting records for your family or matrimonial matter. Whether this relates to maintenance under BNSS Section 144, mutual settlement, custody, or protection, could you share when the marriage/relationship began and what primary relief you are seeking?",
    keyQuestions: [
      "What are the key dates (date of marriage, separation date, and any prior mediation or police/counselling dates)?",
      "Are there dependent children, and what are their ages and current living/schooling arrangements?",
      "Are you seeking monthly maintenance/alimony, return of streedhan/personal belongings, or custody/visitation orders?",
      "What income, employment, or expense records do you have for yourself and the other party?",
      "Have any prior complaints, legal notices, or court petitions been filed by either side?",
    ],
    suggestedResponses: [
      "I have our marriage certificate, expense receipts, and written mediation messages.",
      "I am seeking monthly maintenance and educational support for our child.",
      "We are documenting facts for a mutual consent settlement.",
    ],
  },
};

export function getPromptFlowForCategory(categorySlug: string): CategoryPromptFlow {
  return (
    CATEGORY_PROMPT_FLOWS[categorySlug] || {
      initialGreeting:
        "Hello. I am your NyayaPacket AI intake assistant. Let's organize the key facts and timeline of your legal dispute so a qualified advocate can review your case. Could you briefly describe what happened?",
      keyQuestions: [
        "When did this dispute or incident begin?",
        "Who is the opposing party or organization involved?",
        "What written agreements, receipts, or communications exist?",
        "What specific outcome or legal relief are you looking for?",
      ],
      suggestedResponses: [
        "I have documents and message records available.",
        "The issue started 2 months ago.",
      ],
    }
  );
}
