import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Teatime "../lib/teatime";
import Types "../types/teatime";

mixin (friends : Map.Map<Principal, [Text]>, tokens : Map.Map<Principal, Text>) {
  /// Add an email address to the caller's friends list.
  /// Returns the updated list of friends for the caller.
  public shared ({ caller }) func addFriend(email : Text) : async [Text] {
    Teatime.addFriend(friends, caller, email);
  };

  /// Remove an email address from the caller's friends list.
  /// Returns the updated list of friends for the caller.
  public shared ({ caller }) func removeFriend(email : Text) : async [Text] {
    Teatime.removeFriend(friends, caller, email);
  };

  /// List all saved email addresses for the caller.
  public shared query ({ caller }) func listFriends() : async [Text] {
    Teatime.listFriends(friends, caller);
  };

  /// Store the caller's Google OAuth access token for sending tea-time emails.
  public shared ({ caller }) func setAccessToken(token : Text) : async () {
    Teatime.setAccessToken(tokens, caller, token);
  };

  /// Send the fixed tea-time message to ALL friends on the caller's list in one click.
  /// The button is always active; failures return #err rather than trapping.
  public shared ({ caller }) func sendTeaTime() : async Types.SendResult {
    await Teatime.sendTeaTime(friends, tokens, caller);
  };
};
