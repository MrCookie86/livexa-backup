import React, { useCallback, useEffect, useMemo, useState } from 'react';



import {



  ActivityIndicator,



  Image,



  Pressable,



  RefreshControl,



  ScrollView,



  Text,



  TextInput,



  View,



} from 'react-native';



import { Ionicons } from '@expo/vector-icons';



import { supabase } from './supabaseClient';







type Creator = {



  id: string;



  username: string;



  displayName: string;



  avatarUrl: string | null;



  followersCount: number;



  isFollowing: boolean;



  isFriend: boolean;



};







type FollowingScreenProps = {



  onDiscover: () => void;
  onOpenProfile: (userId: string) => void;



};







export default function FollowingScreen({ onDiscover, onOpenProfile }: FollowingScreenProps) {



  const [creators, setCreators] = useState<Creator[]>([]);



  const [search, setSearch] = useState('');



  const [section, setSection] = useState<'Following' | 'Friends'>('Following');



  const [sort, setSort] = useState<'Default' | 'Name'>('Default');



  const [sortOpen, setSortOpen] = useState(false);



  const [loading, setLoading] = useState(true);



  const [refreshing, setRefreshing] = useState(false);



  const [actionId, setActionId] = useState<string | null>(null);







  const loadFollowing = useCallback(async () => {



    try {



      const { data: authData, error: authError } =



        await supabase.auth.getUser();







      if (authError || !authData.user) {



        setCreators([]);



        return;



      }







      const userId = authData.user.id;







      const { data: followingRows, error: followingError } = await supabase



        .from('profile_follows')



        .select(`



          following_id,



          created_at,



          profiles!profile_follows_following_id_fkey (



            id,



            username,



            display_name,



            avatar_url,



            followers_count



          )



        `)



        .eq('follower_id', userId)



        .order('created_at', { ascending: false });







      if (followingError) {



        console.error('FOLLOWING_LOAD_ERROR:', followingError.message);



        setCreators([]);



        return;



      }







      const { data: friendRows, error: friendError } = await supabase



        .from('profile_follows')



        .select('follower_id')



        .eq('following_id', userId);







      if (friendError) {



        console.error('FOLLOWING_FRIENDS_ERROR:', friendError.message);



      }







      const mutualIds = new Set(



        (friendRows ?? []).map((row) => row.follower_id)



      );







      const mapped: Creator[] = (followingRows ?? [])



        .map((row: any) => {



          const profile = Array.isArray(row.profiles)



            ? row.profiles[0]



            : row.profiles;







          if (!profile?.id) return null;







          return {



            id: profile.id,



            username: profile.username ?? '',



            displayName:



              profile.display_name || profile.username || 'Creator',



            avatarUrl: profile.avatar_url ?? null,



            followersCount: Number(profile.followers_count ?? 0),



            isFollowing: true,



            isFriend: mutualIds.has(profile.id),



          };



        })



        .filter(Boolean) as Creator[];







      setCreators(mapped);







      console.log('FOLLOWING_LOAD_OK:', {



        count: mapped.length,



      });



    } finally {



      setLoading(false);



      setRefreshing(false);



    }



  }, []);







  useEffect(() => {



    loadFollowing();



  }, [loadFollowing]);







  const onRefresh = useCallback(() => {



    setRefreshing(true);



    loadFollowing();



  }, [loadFollowing]);







  const handleUnfollow = async (creator: Creator) => {



    if (actionId) return;







    const { data: authData } = await supabase.auth.getUser();







    if (!authData.user) return;







    setActionId(creator.id);







    const { error } = await supabase



      .from('profile_follows')



      .delete()



      .eq('follower_id', authData.user.id)



      .eq('following_id', creator.id);







    setActionId(null);







    if (error) {



      console.error('FOLLOWING_UNFOLLOW_ERROR:', error.message);



      return;



    }







    setCreators((current) =>



      current.filter((item) => item.id !== creator.id)



    );







    console.log('FOLLOWING_UNFOLLOW_OK:', {



      followingId: creator.id,



    });



  };







  const filteredCreators = useMemo(() => {



    const query = search.trim().toLowerCase();







    let result = creators.filter((creator) => {



      if (section === 'Friends' && !creator.isFriend) return false;







      if (!query) return true;







      return (



        creator.displayName.toLowerCase().includes(query) ||



        creator.username.toLowerCase().includes(query)



      );



    });







    if (sort === 'Name') {



      result = [...result].sort((a, b) =>



        a.displayName.localeCompare(b.displayName)



      );



    }







    return result;



  }, [creators, search, section, sort]);







  const followingCount = creators.length;



  const friendsCount = creators.filter(



    (item) => item.isFriend



  ).length;







  return (



    <View



      style={{



        flex: 1,
        minHeight: 0,



        backgroundColor: '#03070B',



      }}



    >



      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}



        keyboardShouldPersistTaps="handled"



        refreshControl={



          <RefreshControl



            refreshing={refreshing}



            onRefresh={onRefresh}



            tintColor="#19F45B"



          />



        }



        contentContainerStyle={{



          paddingHorizontal: 14,



          paddingTop: 10,



          paddingBottom: 24,



        }}



      >



        <View



          style={{



            flexDirection: 'row',



            alignItems: 'center',



            marginBottom: 14,



          }}



        >



          <View style={{ flex: 1 }}>



            <Text



              style={{



                color: '#FFFFFF',



                fontSize: 23,



                fontWeight: '900',



              }}



            >



              Following



            </Text>







            <Text



              style={{



                color: '#6F7C86',



                fontSize: 12,



                marginTop: 4,



              }}



            >



              {followingCount} following Â· {friendsCount} friends



            </Text>



          </View>







          <Pressable



            onPress={onDiscover}



            style={{



              width: 44,



              height: 44,



              borderRadius: 15,



              backgroundColor: '#0C1511',



              borderWidth: 1,



              borderColor: '#1C3C2A',



              alignItems: 'center',



              justifyContent: 'center',



            }}



          >



            <Ionicons



              name="person-add-outline"



              size={21}



              color="#19F45B"



            />



          </Pressable>



        </View>







        <View



          style={{



            height: 52,



            borderRadius: 17,



            backgroundColor: '#0A1117',



            borderWidth: 1,



            borderColor: '#24303A',



            flexDirection: 'row',



            alignItems: 'center',



            paddingHorizontal: 15,



            marginBottom: 11,



          }}



        >



          <Ionicons



            name="search-outline"



            size={22}



            color="#8D99A3"



          />







          <TextInput



            value={search}



            onChangeText={setSearch}



            placeholder="Search following..."



            placeholderTextColor="#697580"



            autoCapitalize="none"



            style={{



              flex: 1,



              color: '#FFFFFF',



              fontSize: 14,



              marginLeft: 10,



              paddingVertical: 0,



            }}



          />







          {!!search && (



            <Pressable onPress={() => setSearch('')}>



              <Ionicons



                name="close-circle"



                size={20}



                color="#71808B"



              />



            </Pressable>



          )}



        </View>







        <View



          style={{



            flexDirection: 'row',



            alignItems: 'center',



            marginBottom: 12,



          }}



        >



          <View



            style={{



              flex: 1,



              flexDirection: 'row',



              gap: 8,



            }}



          >



            {[



              {



                key: 'Following' as const,



                label: `Following ${followingCount}`,



              },



              {



                key: 'Friends' as const,



                label: `Friends ${friendsCount}`,



              },



            ].map((item) => {



              const active = section === item.key;







              return (



                <Pressable



                  key={item.key}



                  onPress={() => setSection(item.key)}



                  style={{



                    height: 40,



                    paddingHorizontal: 15,



                    borderRadius: 20,



                    backgroundColor: active



                      ? '#19F45B'



                      : '#0B1117',



                    borderWidth: 1,



                    borderColor: active



                      ? '#19F45B'



                      : '#25313A',



                    justifyContent: 'center',



                  }}



                >



                  <Text



                    style={{



                      color: active



                        ? '#031006'



                        : '#AAB4BE',



                      fontSize: 12,



                      fontWeight: '900',



                    }}



                  >



                    {item.label}



                  </Text>



                </Pressable>



              );



            })}



          </View>







          <Pressable



            onPress={() =>



              setSortOpen((value) => !value)



            }



            style={{



              width: 40,



              height: 40,



              borderRadius: 20,



              backgroundColor: '#0B1117',



              borderWidth: 1,



              borderColor: '#25313A',



              alignItems: 'center',



              justifyContent: 'center',



            }}



          >



            <Ionicons



              name="options-outline"



              size={19}



              color="#19F45B"



            />



          </Pressable>



        </View>







        {sortOpen && (



          <View



            style={{



              alignSelf: 'flex-end',



              width: 150,



              borderRadius: 16,



              backgroundColor: '#0D151C',



              borderWidth: 1,



              borderColor: '#263640',



              paddingVertical: 5,



              marginBottom: 10,



            }}



          >



            {(['Default', 'Name'] as const).map((item) => (



              <Pressable



                key={item}



                onPress={() => {



                  setSort(item);



                  setSortOpen(false);



                }}



                style={{



                  height: 42,



                  paddingHorizontal: 14,



                  flexDirection: 'row',



                  alignItems: 'center',



                  justifyContent: 'space-between',



                }}



              >



                <Text



                  style={{



                    color: '#FFFFFF',



                    fontSize: 12,



                    fontWeight: '700',



                  }}



                >



                  {item}



                </Text>







                {sort === item && (



                  <Ionicons



                    name="checkmark"



                    size={17}



                    color="#19F45B"



                  />



                )}



              </Pressable>



            ))}



          </View>



        )}







        {loading ? (



          <View



            style={{



              paddingVertical: 80,



              alignItems: 'center',



            }}



          >



            <ActivityIndicator



              size="small"



              color="#19F45B"



            />







            <Text



              style={{



                color: '#697580',



                fontSize: 13,



                marginTop: 12,



              }}



            >



              Loading your following...



            </Text>



          </View>



        ) : filteredCreators.length === 0 ? (



          <View



            style={{



              borderRadius: 22,



              backgroundColor: '#091016',



              borderWidth: 1,



              borderColor: '#17242D',



              paddingHorizontal: 24,



              paddingVertical: 58,



              alignItems: 'center',



            }}



          >



            <View



              style={{



                width: 68,



                height: 68,



                borderRadius: 22,



                backgroundColor: '#0C1711',



                borderWidth: 1,



                borderColor: '#1C3C2A',



                alignItems: 'center',



                justifyContent: 'center',



              }}



            >



              <Ionicons



                name={



                  search



                    ? 'search-outline'



                    : 'people-outline'



                }



                size={31}



                color="#19F45B"



              />



            </View>







            <Text



              style={{



                color: '#FFFFFF',



                fontSize: 17,



                fontWeight: '900',



                marginTop: 16,



              }}



            >



              {search



                ? 'No creators found'



                : section === 'Friends'



                  ? 'No friends yet'



                  : 'You are not following anyone yet'}



            </Text>







            <Text



              style={{



                color: '#697580',



                fontSize: 13,



                lineHeight: 19,



                textAlign: 'center',



                marginTop: 7,



                maxWidth: 290,



              }}



            >



              {search



                ? 'Try another name or username.'



                : 'Discover creators and follow the people you want to see here.'}



            </Text>







            {!search && section === 'Following' && (



              <Pressable



                onPress={onDiscover}



                style={{



                  height: 45,



                  paddingHorizontal: 20,



                  borderRadius: 18,



                  backgroundColor: '#19F45B',



                  alignItems: 'center',



                  justifyContent: 'center',



                  marginTop: 18,



                  flexDirection: 'row',



                }}



              >



                <Ionicons



                  name="sparkles-outline"



                  size={18}



                  color="#031006"



                />







                <Text



                  style={{



                    color: '#031006',



                    fontSize: 13,



                    fontWeight: '900',



                    marginLeft: 7,



                  }}



                >



                  Discover creators



                </Text>



              </Pressable>



            )}



          </View>



        ) : (



          <View



            style={{



              borderRadius: 22,



              backgroundColor: 'rgba(9,15,20,0.96)',



              borderWidth: 1,



              borderColor: '#17242D',



              overflow: 'hidden',



            }}



          >



            {filteredCreators.map((creator, index) => (



              <Pressable



                key={creator.id}

                onPress={() => onOpenProfile(creator.id)}



                style={{



                  minHeight: 82,



                  paddingHorizontal: 12,



                  paddingVertical: 10,



                  flexDirection: 'row',



                  alignItems: 'center',



                  borderBottomWidth:



                    index < filteredCreators.length - 1



                      ? 1



                      : 0,



                  borderBottomColor: '#152129',



                }}



              >



                <View



                  style={{



                    width: 57,



                    height: 57,



                    borderRadius: 29,



                    borderWidth: 2,



                    borderColor: creator.isFriend



                      ? '#B8FF65'



                      : '#19F45B',



                    padding: 2,



                  }}



                >



                  {creator.avatarUrl ? (



                    <Image



                      source={{



                        uri: creator.avatarUrl,



                      }}



                      style={{



                        width: '100%',



                        height: '100%',



                        borderRadius: 27,



                      }}



                    />



                  ) : (



                    <View



                      style={{



                        flex: 1,



                        borderRadius: 27,



                        backgroundColor: '#16221C',



                        alignItems: 'center',



                        justifyContent: 'center',



                      }}



                    >



                      <Ionicons



                        name="person"



                        size={24}



                        color="#7C8A84"



                      />



                    </View>



                  )}



                </View>







                <View



                  style={{



                    flex: 1,



                    minWidth: 0,



                    marginLeft: 12,



                    marginRight: 8,



                  }}



                >



                  <View



                    style={{



                      flexDirection: 'row',



                      alignItems: 'center',



                    }}



                  >



                    <Text



                      numberOfLines={1}



                      style={{



                        flexShrink: 1,



                        color: '#FFFFFF',



                        fontSize: 14,



                        fontWeight: '800',



                      }}



                    >



                      {creator.displayName}



                    </Text>







                    {creator.isFriend && (



                      <View



                        style={{



                          marginLeft: 6,



                          paddingHorizontal: 6,



                          height: 18,



                          borderRadius: 9,



                          backgroundColor: '#102117',



                          borderWidth: 1,



                          borderColor: '#294C35',



                          justifyContent: 'center',



                        }}



                      >



                        <Text



                          style={{



                            color: '#B8FF65',



                            fontSize: 8,



                            fontWeight: '900',



                          }}



                        >



                          FRIENDS



                        </Text>



                      </View>



                    )}



                  </View>







                  <Text



                    numberOfLines={1}



                    style={{



                      color: '#7F8B95',



                      fontSize: 12,



                      marginTop: 4,



                    }}



                  >



                    @{creator.username}



                  </Text>







                  <Text



                    style={{



                      color: '#59666F',



                      fontSize: 10,



                      marginTop: 4,



                    }}



                  >



                    {creator.followersCount.toLocaleString()} followers



                  </Text>



                </View>







                <Pressable



                  disabled={actionId === creator.id}



                  onPress={() =>



                    handleUnfollow(creator)



                  }



                  style={{



                    minWidth: 92,



                    height: 38,



                    paddingHorizontal: 12,



                    borderRadius: 19,



                    backgroundColor: '#19F45B',



                    borderWidth: 1,



                    borderColor: '#19F45B',



                    alignItems: 'center',



                    justifyContent: 'center',



                  }}



                >



                  {actionId === creator.id ? (



                    <ActivityIndicator



                      size="small"



                      color="#031006"



                    />



                  ) : (



                    <View



                      style={{



                        flexDirection: 'row',



                        alignItems: 'center',



                      }}



                    >



                      <Ionicons



                        name="checkmark"



                        size={15}



                        color="#031006"



                      />







                      <Text



                        style={{



                          color: '#031006',



                          fontSize: 12,



                          fontWeight: '900',



                          marginLeft: 5,



                        }}



                      >



                        Following



                      </Text>



                    </View>



                  )}



                </Pressable>



              </Pressable>



            ))}



          </View>



        )}







        <Pressable



          onPress={onDiscover}



          style={{



            height: 48,



            marginTop: 14,



            borderRadius: 18,



            backgroundColor: '#0B1510',



            borderWidth: 1,



            borderColor: '#1C4A2D',



            alignItems: 'center',



            justifyContent: 'center',



            flexDirection: 'row',



          }}



        >



          <Ionicons



            name="sparkles-outline"



            size={18}



            color="#19F45B"



          />







          <Text



            style={{



              color: '#19F45B',



              fontSize: 14,



              fontWeight: '900',



              marginLeft: 8,



            }}



          >



            Discover more creators



          </Text>



        </Pressable>



      </ScrollView>



    </View>



  );



}
