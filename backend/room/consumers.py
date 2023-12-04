import uuid
import json
import logging
import asyncio
from channels.generic.websocket import AsyncWebsocketConsumer

logger = logging.getLogger(__name__)

class RoomConsumer(AsyncWebsocketConsumer):
    # 訪問者数
    visitor_count: int = 0
    # 訪問者ID
    visitor_id: dict = {}

    """
    クライアントがWebSocketに接続したときに実行し、
    接続を特定のグループ (room) に追加して接続を受け入れる
    """
    async def connect(self):
        self.room_group_name: str = 'room'
        # ルームグループに参加
        await self.channel_layer.group_add(
            self.room_group_name,
            self.channel_name
        )
        # 接続を受け入れる
        await self.accept()
        # 訪問者数を増やす
        RoomConsumer.visitor_count += 1
        # 訪問者IDを生成
        RoomConsumer.visitor_id[self.channel_name] = str(uuid.uuid4())[:8]
        # ログ出力
        logger.info(f"{self.channel_name} チャンネルを {self.room_group_name} に追加しました")
        logger.info(f"訪問者数: {RoomConsumer.visitor_count}")
        logger.info(f"訪問者ID: {RoomConsumer.visitor_id[self.channel_name]}")
        # WebSocket に訪問者数と訪問者IDを送信
        await self.send(text_data=json.dumps({
            'visitor_count': RoomConsumer.visitor_count,
            'visitor_id': RoomConsumer.visitor_id[self.channel_name]
        }))
        # 訪問者数を定期的に送信
        self.send_visitor_count_task = asyncio.create_task(self.send_visitor_count())

    """
    クライアントがWebSocketから切断したときに呼び出され、
    接続を特定のグループ (room) から削除する
    """
    async def disconnect(self, close_code):
        # 退出グループ
        await self.channel_layer.group_discard(
            self.room_group_name,
            self.channel_name
        )
        # 訪問者数を減らす
        RoomConsumer.visitor_count -= 1
        logger.info(f"Visitor count: {RoomConsumer.visitor_count}")
        # WebSocket に訪問者数を送信
        await self.send(text_data=json.dumps({
            'visitor_count': RoomConsumer.visitor_count
        }))
        # 訪問者数の送信を停止
        self.send_visitor_count_task.cancel()

    """
    訪問者数を定期的に送信
    """
    async def send_visitor_count(self):
        while True:
            await self.send(text_data=json.dumps({
                'visitor_count': RoomConsumer.visitor_count
            }))
            # 1秒ごとに訪問者数を送信
            await asyncio.sleep(1)

    """
    クライアントからメッセージを受信したときに実行し、
    受信したメッセージを特定のグループ(room)へ送信
    """
    async def receive(self, text_data):
        text_data_json = json.loads(text_data)
        message = text_data_json['msg']
        # ルームグループにメッセージを送信
        await self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'room_message',
                'message': message
            }
        )
    
    """
    特定のグループからメッセージを受信したときに呼び出され、
    受信したメッセージをクライアントに送信
    """
    async def room_message(self, event):
        message = event['message']
        # WebSocket にメッセージを送信
        await self.send(text_data=json.dumps({
            'message': message
        }))