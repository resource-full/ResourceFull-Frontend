export interface PaymentInitialization {
  authorizationUrl: string;
  reference: string;
}

export interface InitializePaymentResponse {
  success: boolean;
  data: PaymentInitialization;
}

export interface VerifyPaymentResponse {
  success: boolean;
  data: {
    status: 'success' | 'failed' | 'pending';
    amount: number;
    reference: string;
    // The backend also returns these, confirmed against the live API —
    // present on every outcome (success/failed/pending), not just success.
    currency?: string;
    item?: string;
    itemType?: 'Resource' | 'Pathway' | 'Hub';
  };
}

export interface PurchaseStatusResponse {
  success: boolean;
  data: {
    hasPurchased: boolean;
    purchaseDate?: string;
  };
}
