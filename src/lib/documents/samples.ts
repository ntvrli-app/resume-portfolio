import type { DocumentSample } from './types';

/** Entirely synthetic fixtures: no customer, employer or commercial source data. */
export const documentSamples: DocumentSample[] = [
  {
    id: 'invoice',
    name: 'Studio invoice',
    filename: 'studio-invoice.txt',
    description: 'A synthetic invoice with explicit amounts and an unambiguous due date.',
    text: `INVOICE — SYNTHETIC DEMONSTRATION
Invoice number: DEMO-2026-042
Supplier: Northstar Example Studio
Customer: Example Trading Company
Issue date: 2026-12-01
Due date: 2026-12-20
Currency: ZAR

Description                       Amount
Interface design                  8,000.00
Engineering review                4,000.00
Subtotal: ZAR 12,000.00
Tax: ZAR 1,800.00
Total: ZAR 13,800.00

Payment terms: Payment within 19 days of issue.
This is fictional portfolio test data. It is not a real invoice.`,
  },
  {
    id: 'lease',
    name: 'Rental agreement',
    filename: 'rental-agreement.md',
    description: 'A synthetic rental agreement with traceable terms and a missing deposit.',
    text: `# RENTAL AGREEMENT — SYNTHETIC DEMONSTRATION

Tenant: Alex Example
Landlord: Sample Property Holdings
Property: Unit 12, 100 Example Avenue, Johannesburg
Monthly rent: ZAR 9,500.00
Currency: ZAR
Start date: 2027-01-01
End date: 2027-12-31
Payment due: 1st day of each month

The tenant is responsible for electricity usage.
The landlord is responsible for structural maintenance.
No deposit amount is stated in this sample.
This fictional agreement is provided only for testing.`,
  },
  {
    id: 'conflict',
    name: 'Conflicting totals',
    filename: 'conflicting-invoice.txt',
    description: 'Two totals and an ambiguous date demonstrate review flags and abstention.',
    text: `INVOICE — SYNTHETIC DEMONSTRATION
Invoice number: DEMO-CONFLICT-07
Supplier: Example Supply Company
Currency: USD
Due date: 03/04/2027
Total: USD 1,200.00

Revision note: A second amount appears below without an explicit supersession.
Total: USD 1,450.00
This fictional document deliberately contains contradictions.`,
  },
  {
    id: 'csv',
    name: 'Invoice CSV',
    filename: 'invoice-record.csv',
    description: 'A synthetic header-and-record CSV with quoted values.',
    text: `Invoice number,Supplier,Total,Currency,Due date
DEMO-CSV-11,"Example Studio, Ltd","2,400.00",GBP,2027-02-15`,
  },
];
