using System.Text.Json.Serialization;

namespace TinkoffPaymentGateway.Models
{
    // Ответ на запрос выписки по счету клиента
    public class StatementResponse
    {
        [JsonPropertyName("balances")]
        public Balances? Balances { get; set; }

        [JsonPropertyName("operations")]
        public List<Operation>? Operations { get; set; }

        [JsonPropertyName("nextCursor")]
        public string? NextCursor { get; set; }
    }

    // Балансы по счету
    public class Balances
    {
        [JsonPropertyName("balanceBegin")]
        public decimal BalanceBegin { get; set; }

        [JsonPropertyName("balanceEnd")]
        public decimal BalanceEnd { get; set; }

        [JsonPropertyName("credit")]
        public decimal Credit { get; set; }

        [JsonPropertyName("debit")]
        public decimal Debit { get; set; }

        [JsonPropertyName("creditAuthorizations")]
        public decimal CreditAuthorizations { get; set; }

        [JsonPropertyName("debitAuthorizations")]
        public decimal DebitAuthorizations { get; set; }

        [JsonPropertyName("operationsCount")]
        public int OperationsCount { get; set; }

        [JsonPropertyName("balances")]
        public List<DailyBalance>? DailyBalances { get; set; }
    }

    // Баланс за день
    public class DailyBalance
    {
        [JsonPropertyName("date")]
        public string? Date { get; set; }

        [JsonPropertyName("balanceBegin")]
        public decimal BalanceBegin { get; set; }

        [JsonPropertyName("balanceEnd")]
        public decimal BalanceEnd { get; set; }

        [JsonPropertyName("credit")]
        public decimal Credit { get; set; }

        [JsonPropertyName("debit")]
        public decimal Debit { get; set; }

        [JsonPropertyName("creditAuthorizations")]
        public decimal CreditAuthorizations { get; set; }

        [JsonPropertyName("debitAuthorizations")]
        public decimal DebitAuthorizations { get; set; }

        [JsonPropertyName("operationsCount")]
        public int OperationsCount { get; set; }
    }

    // Операция по счету
    public class Operation
    {
        [JsonPropertyName("operationDate")]
        public DateTime? OperationDate { get; set; }

        [JsonPropertyName("operationId")]
        public string? OperationId { get; set; }

        [JsonPropertyName("operationStatus")]
        public string? OperationStatus { get; set; }

        [JsonPropertyName("accountNumber")]
        public string? AccountNumber { get; set; }

        [JsonPropertyName("bic")]
        public string? Bic { get; set; }

        [JsonPropertyName("typeOfOperation")]
        public string? TypeOfOperation { get; set; }

        [JsonPropertyName("category")]
        public string? Category { get; set; }

        [JsonPropertyName("trxnPostDate")]
        public DateTime? TrxnPostDate { get; set; }

        [JsonPropertyName("authorizationDate")]
        public DateTime? AuthorizationDate { get; set; }

        [JsonPropertyName("drawDate")]
        public DateTime? DrawDate { get; set; }

        [JsonPropertyName("chargeDate")]
        public DateTime? ChargeDate { get; set; }

        [JsonPropertyName("docDate")]
        public DateTime? DocDate { get; set; }

        [JsonPropertyName("documentNumber")]
        public string? DocumentNumber { get; set; }

        [JsonPropertyName("payVo")]
        public string? PayVo { get; set; }

        [JsonPropertyName("vo")]
        public string? Vo { get; set; }

        [JsonPropertyName("priority")]
        public int? Priority { get; set; }

        [JsonPropertyName("operationAmount")]
        public decimal? OperationAmount { get; set; }

        [JsonPropertyName("operationCurrencyDigitalCode")]
        public string? OperationCurrencyDigitalCode { get; set; }

        [JsonPropertyName("accountAmount")]
        public decimal? AccountAmount { get; set; }

        [JsonPropertyName("accountCurrencyDigitalCode")]
        public string? AccountCurrencyDigitalCode { get; set; }

        [JsonPropertyName("rubleAmount")]
        public decimal? RubleAmount { get; set; }

        [JsonPropertyName("description")]
        public string? Description { get; set; }

        [JsonPropertyName("payPurpose")]
        public string? PayPurpose { get; set; }

        [JsonPropertyName("payer")]
        public PartyInfo? Payer { get; set; }

        [JsonPropertyName("receiver")]
        public PartyInfo? Receiver { get; set; }

        [JsonPropertyName("counterParty")]
        public CounterParty? CounterParty { get; set; }

        [JsonPropertyName("cardNumber")]
        public string? CardNumber { get; set; }

        [JsonPropertyName("ucid")]
        public long? Ucid { get; set; }

        [JsonPropertyName("mcc")]
        public string? Mcc { get; set; }

        [JsonPropertyName("merch")]
        public Merchant? Merch { get; set; }

        [JsonPropertyName("rrn")]
        public string? Rrn { get; set; }

        [JsonPropertyName("acquirerId")]
        public string? AcquirerId { get; set; }

        [JsonPropertyName("tax")]
        public TaxInfo? Tax { get; set; }
    }

    // Информация о плательщике/получателе
    public class PartyInfo
    {
        [JsonPropertyName("acct")]
        public string? Acct { get; set; }

        [JsonPropertyName("name")]
        public string? Name { get; set; }

        [JsonPropertyName("inn")]
        public string? Inn { get; set; }

        [JsonPropertyName("kpp")]
        public string? Kpp { get; set; }

        [JsonPropertyName("bicRu")]
        public string? BicRu { get; set; }

        [JsonPropertyName("bicSwift")]
        public string? BicSwift { get; set; }

        [JsonPropertyName("bankName")]
        public string? BankName { get; set; }

        [JsonPropertyName("corAcct")]
        public string? CorAcct { get; set; }
    }

    // Контрагент
    public class CounterParty
    {
        [JsonPropertyName("account")]
        public string? Account { get; set; }

        [JsonPropertyName("bankBic")]
        public string? BankBic { get; set; }

        [JsonPropertyName("bankName")]
        public string? BankName { get; set; }

        [JsonPropertyName("bankSwiftCode")]
        public string? BankSwiftCode { get; set; }

        [JsonPropertyName("corrAccount")]
        public string? CorrAccount { get; set; }

        [JsonPropertyName("inn")]
        public string? Inn { get; set; }

        [JsonPropertyName("kpp")]
        public string? Kpp { get; set; }

        [JsonPropertyName("name")]
        public string? Name { get; set; }
    }

    // Информация о мерчанте
    public class Merchant
    {
        [JsonPropertyName("address")]
        public string? Address { get; set; }

        [JsonPropertyName("city")]
        public string? City { get; set; }

        [JsonPropertyName("index")]
        public string? Index { get; set; }

        [JsonPropertyName("country")]
        public string? Country { get; set; }

        [JsonPropertyName("name")]
        public string? Name { get; set; }
    }

    // Налоговая информация
    public class TaxInfo
    {
        [JsonPropertyName("kbk")]
        public string? Kbk { get; set; }

        [JsonPropertyName("oktmo")]
        public string? Oktmo { get; set; }

        [JsonPropertyName("payerStatus")]
        public string? PayerStatus { get; set; }

        [JsonPropertyName("evidence")]
        public string? Evidence { get; set; }

        [JsonPropertyName("period")]
        public string? Period { get; set; }

        [JsonPropertyName("nalType")]
        public string? NalType { get; set; }

        [JsonPropertyName("docNumber")]
        public string? DocNumber { get; set; }

        [JsonPropertyName("docDate")]
        public string? DocDate { get; set; }

        [JsonPropertyName("uin")]
        public string? Uin { get; set; }

        [JsonPropertyName("thirdPartyInn")]
        public string? ThirdPartyInn { get; set; }

        [JsonPropertyName("thirdPartyKpp")]
        public string? ThirdPartyKpp { get; set; }
    }
}

