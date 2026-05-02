import { useEffect, useMemo, useState } from "react";
import {
  CometChatMessageComposer,
  CometChatMessageHeader,
  CometChatMessageList,
  CometChatUsers,
} from "@cometchat/chat-uikit-react";
import { CometChat } from "@cometchat/chat-sdk-javascript";
import { listFriends } from "../lib/api";

type Props = { refreshToken: number };

export function ConversationsPage({ refreshToken }: Props) {
  const [selectedUser, setSelectedUser] = useState<CometChat.User | undefined>(undefined);
  const [friendUids, setFriendUids] = useState<string[]>([]);

  useEffect(() => {
    listFriends()
      .then(({ friends }) => setFriendUids(friends.map((f) => f.uid)))
      .catch(() => {});
  }, [refreshToken]);

  const usersRequestBuilder = useMemo(() => {
    // This ensures the left sidebar shows *friends*, not just existing conversations.
    // We filter by the backend's friend list so it's aligned with the "friends-only" rule.
    const b = new CometChat.UsersRequestBuilder().setLimit(100);
    // IMPORTANT: If we don't filter, CometChatUsers will show *all users*.
    // We want friends only inside Conversations.
    b.setUIDs(friendUids);
    return b;
  }, [friendUids]);

  return (
    <div className="conversationsLayout">
      <div className="left">
        <div className="leftHeader">
          <div className="title">Friends</div>
          <div className="muted">Pick a friend to start chatting.</div>
        </div>
        <div className="leftBody">
          {friendUids.length === 0 ? (
            <div className="empty" style={{ margin: 12 }}>
              No friends yet.
            </div>
          ) : (
            <CometChatUsers
              usersRequestBuilder={usersRequestBuilder}
              activeUser={selectedUser}
              onItemClick={(u) => setSelectedUser(u)}
            />
          )}
        </div>
      </div>

      <div className="right">
        {selectedUser ? (
          <div className="chat">
            <CometChatMessageHeader user={selectedUser} />
            <CometChatMessageList user={selectedUser} />
            <CometChatMessageComposer user={selectedUser} />
          </div>
        ) : (
          <div className="emptyChat">
            {friendUids.length === 0
              ? "No friends yet. Accept a friend request first."
              : "Select a friend to start chatting."}
          </div>
        )}
      </div>
    </div>
  );
}

