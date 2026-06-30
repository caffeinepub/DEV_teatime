import Map "mo:core/Map";
import Principal "mo:core/Principal";
import MixinViews "mo:caffeineai-data-viewer/MixinViews";
import TeatimeApi "mixins/teatime-api";

actor {
  let friends : Map.Map<Principal, [Text]>;
  let tokens : Map.Map<Principal, Text>;

  include MixinViews();
  include TeatimeApi(friends, tokens);
};
