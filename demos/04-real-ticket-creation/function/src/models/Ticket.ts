export interface TriageResult {
  category: string;
  subCategory?: string;
  priority: string;
  confidence?: number;
}

export interface HierarchicalTriageResult {
  mainCategory: string;
  subCategory: string;
  confidence: number;
  alternativeMatches?: Array<{
    mainCategory: string;
    subCategory: string;
    confidence: number;
  }>;
}

export interface RAGResult {
  answer: string;
  confidence: number;
  sources?: string[];
}

export interface SupportTicket {
  Title: string;
  Description?: string;  // Optional field for ticket details
  Status: string;
  Priority: string;
  Category: string;
  SubCategory?: string;  // New field for hierarchical classification
  CustomerEmail: string;
  AIResponse: string;
  TicketID: string;
  Confidence: number;
  EmailMessageId?: string;  // For email-based tickets
}

export interface EmailMessage {
  id: string;
  subject: string;
  from: {
    emailAddress: {
      address: string;
      name: string;
    };
  };
  body: {
    content: string;
    contentType: string;
  };
  receivedDateTime: string;
}
