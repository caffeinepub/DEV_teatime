module {
  /// Result of a tea-time send operation.
  /// #ok means the email was dispatched to all recipients.
  /// #err carries a human-readable reason (e.g. "no recipients", "send failed: ...").
  public type SendResult = {
    #ok;
    #err : Text;
  };
};
