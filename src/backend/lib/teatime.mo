import Array "mo:core/Array";
import Base64 "mo:core/Base64";
import Blob "mo:core/Blob";
import Error "mo:core/Error";
import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Text "mo:core/Text";
import Types "../types/teatime";
import GmailConfig "mo:googlemail-client/Config";
import Message "mo:googlemail-client/Models/Message";
import UsersApi "mo:googlemail-client/Apis/UsersApi";

module {
  /// Fixed sender email address for all tea-time invitations.
  public let senderEmail : Text = "ggreif@gmail.com";

  /// Fixed, non-editable tea-time message body.
  public let teaTimeMessage : Text = "Tea time! Come join me for tea";

  /// Fixed subject line for the tea-time invitation.
  public let teaTimeSubject : Text = "Tea time!";

  /// Add an email address to the caller's friends list if not already present.
  /// Returns the updated list of friends for the caller.
  public func addFriend(
    friends : Map.Map<Principal, [Text]>,
    caller : Principal,
    email : Text,
  ) : [Text] {
    let current = switch (friends.get(caller)) {
      case (?list) list;
      case null [];
    };
    if (current.contains(email)) {
      current;
    } else {
      let updated = current.concat([email]);
      friends.add(caller, updated);
      updated;
    };
  };

  /// Remove an email address from the caller's friends list if present.
  /// Returns the updated list of friends for the caller.
  public func removeFriend(
    friends : Map.Map<Principal, [Text]>,
    caller : Principal,
    email : Text,
  ) : [Text] {
    let current = switch (friends.get(caller)) {
      case (?list) list;
      case null [];
    };
    let updated = current.filter(func(e : Text) : Bool { e != email });
    friends.add(caller, updated);
    updated;
  };

  /// List all saved email addresses for the caller.
  public func listFriends(
    friends : Map.Map<Principal, [Text]>,
    caller : Principal,
  ) : [Text] {
    switch (friends.get(caller)) {
      case (?list) list;
      case null [];
    };
  };

  /// Store the caller's Google OAuth access token for use by sendTeaTime.
  public func setAccessToken(
    tokens : Map.Map<Principal, Text>,
    caller : Principal,
    token : Text,
  ) : () {
    tokens.add(caller, token);
  };

  /// Send the fixed tea-time message to every email on the caller's friends list.
  /// Returns #ok on success, or #err with a reason (e.g. empty list, send failure).
  /// Does NOT trap — failures are returned as #err.
  public func sendTeaTime(
    friends : Map.Map<Principal, [Text]>,
    tokens : Map.Map<Principal, Text>,
    caller : Principal,
  ) : async Types.SendResult {
    let recipients = switch (friends.get(caller)) {
      case (?list) list;
      case null [];
    };
    if (recipients.size() == 0) {
      return #err "no recipients on your friends list";
    };
    let token = switch (tokens.get(caller)) {
      case (?t) t;
      case null return #err "no Google access token set — call setAccessToken first";
    };
    let toHeader = recipients.vals().join(", ");
    let rawText =
      "From: " # senderEmail # "\r\n" #
      "To: " # toHeader # "\r\n" #
      "Subject: " # teaTimeSubject # "\r\n" #
      "Content-Type: text/plain; charset=utf-8\r\n" #
      "\r\n" #
      teaTimeMessage;
    let rawBlob = rawText.encodeUtf8();
    let message : Message.Message = {
      Message.init({}) with
      raw = ?rawBlob;
    };
    let config : GmailConfig.Config = {
      GmailConfig.defaultConfig with
      auth = ?#bearer(token);
    };
    let api = UsersApi.UsersApi(config);
    try {
      let _ = await api.gmail_users_messages_send(
        senderEmail,
        #_1_,
        "",
        #json,
        "",
        "",
        "",
        "",
        false,
        "",
        "",
        "",
        message,
      );
      #ok;
    } catch (e) {
      #err("send failed: " # e.message());
    };
  };
};
