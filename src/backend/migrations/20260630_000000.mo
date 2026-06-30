import Map "mo:core/Map";
import Principal "mo:core/Principal";

module {
  type OldActor = {};
  type NewActor = {
    friends : Map.Map<Principal, [Text]>;
    tokens : Map.Map<Principal, Text>;
  };

  public func migration(old : OldActor) : NewActor {
    {
      friends = Map.empty<Principal, [Text]>();
      tokens = Map.empty<Principal, Text>();
    };
  };
};
