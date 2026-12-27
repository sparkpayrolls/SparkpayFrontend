import { HttpRepository } from '../repo/http.repo';
import {
  DirectDebitAuthorization,
  DirectDebitBank,
  PaymentMethod,
} from '../types';

export class PaymentModule extends HttpRepository {
  async getPaymentMethods(countryId: string) {
    const { data } = await this.get<PaymentMethod[]>(
      `/payments/${countryId}/supported`,
    );

    return data;
  }

  async getPaymentReference(payload?: unknown) {
    const { data } = await this.post<string>(
      `/payments/get-reference`,
      payload,
    );

    return data;
  }

  async generateDynamicVirtualAccount(payload?: unknown) {
    const { data } = await this.post<string>(`/payments/generate-dva`, payload);

    return data;
  }

  async getDirectDebitBanks() {
    const { data } = await this.get<DirectDebitBank[]>(
      `/payments/direct-debit/banks`,
    );
    return data;
  }

  async getDirectDebitAuthorizations() {
    const { data } = await this.get<DirectDebitAuthorization[]>(
      `/payments/direct-debit/authorizations`,
    );
    return data;
  }

  async createDirectDebitAuthorization(payload: {
    bankId: string;
    accountNumber: string;
    description?: string;
    startDate?: string;
    endDate?: string;
  }) {
    const { data } = await this.post<DirectDebitAuthorization>(
      `/payments/direct-debit/authorizations`,
      payload,
    );
    return data;
  }

  async refreshDirectDebitAuthorization(id: string) {
    const { data } = await this.post<DirectDebitAuthorization>(
      `/payments/direct-debit/authorizations/${id}/refresh`,
      {},
    );
    return data;
  }

  async debitDirectDebitAuthorization(
    id: string,
    payload: { amount: number; narration?: string },
  ) {
    const { data } = await this.post(
      `/payments/direct-debit/authorizations/${id}/debits`,
      payload,
    );
    return data;
  }
}
