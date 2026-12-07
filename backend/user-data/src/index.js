import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  PutCommand,
  QueryCommand,
} from '@aws-sdk/lib-dynamodb'

const dynamo = DynamoDBDocumentClient.from(new DynamoDBClient({}))
const tableName = process.env.USER_DATA_TABLE || 'RepVeltaUserData'

const headers = {
  'Access-Control-Allow-Origin': process.env.ALLOWED_ORIGIN || '*',
  'Access-Control-Allow-Headers': 'authorization,content-type',
  'Access-Control-Allow-Methods': 'OPTIONS,DELETE,GET,PUT',
  'Content-Type': 'application/json',
}

const response = (statusCode, body) => ({
  statusCode,
  headers,
  body: JSON.stringify(body),
})

const getUserId = (event) => {
  const claims =
    event.requestContext?.authorizer?.jwt?.claims ||
    event.requestContext?.authorizer?.claims ||
    {}

  return claims.sub || ''
}

const isValidDataKey = (value) =>
  /^[a-z][a-z0-9-]{0,30}#[A-Za-z0-9._:-]{1,100}$/.test(String(value || ''))

const isValidPrefix = (value) => /^[a-z][a-z0-9-]{0,30}$/.test(String(value || ''))

export const handler = async (event) => {
  const method = event.requestContext?.http?.method || event.httpMethod || ''
  if (method === 'OPTIONS') return response(204, {})

  const userId = getUserId(event)
  if (!userId) return response(401, { message: 'Authentication is required.' })

  try {
    if (method === 'GET') {
      const dataKey = String(event.queryStringParameters?.key || '').trim()
      const prefix = String(event.queryStringParameters?.prefix || '').trim()

      if (!isValidDataKey(dataKey) && !isValidPrefix(prefix)) {
        return response(400, { message: 'A valid data key or prefix is required.' })
      }

      const keyPrefix = isValidDataKey(dataKey) ? dataKey : `${prefix}#`
      const result = await dynamo.send(
        new QueryCommand({
          TableName: tableName,
          ConsistentRead: true,
          KeyConditionExpression: 'userId = :userId AND begins_with(dataKey, :prefix)',
          ExpressionAttributeValues: {
            ':userId': userId,
            ':prefix': keyPrefix,
          },
        }),
      )

      return response(200, {
        items: (result.Items || []).map((item) => ({
          key: item.dataKey,
          value: item.value,
          updatedAt: item.updatedAt,
        })),
      })
    }

    if (method === 'PUT') {
      const body = JSON.parse(event.body || '{}')
      const dataKey = String(body.key || '').trim()
      const valueSize = Buffer.byteLength(JSON.stringify(body.value ?? null), 'utf8')

      if (!isValidDataKey(dataKey)) {
        return response(400, { message: 'A valid data key is required.' })
      }
      if (valueSize > 100000) {
        return response(413, { message: 'This user data record is too large.' })
      }

      const item = {
        userId,
        dataKey,
        value: body.value ?? null,
        updatedAt: new Date().toISOString(),
      }
      await dynamo.send(new PutCommand({ TableName: tableName, Item: item }))
      return response(200, { key: dataKey, value: item.value, updatedAt: item.updatedAt })
    }

    if (method === 'DELETE') {
      const dataKey = String(event.queryStringParameters?.key || '').trim()
      if (!isValidDataKey(dataKey)) {
        return response(400, { message: 'A valid data key is required.' })
      }

      await dynamo.send(
        new DeleteCommand({ TableName: tableName, Key: { userId, dataKey } }),
      )
      return response(200, { deleted: true, key: dataKey })
    }

    return response(405, { message: 'Method not allowed.' })
  } catch (error) {
    if (error instanceof SyntaxError) {
      return response(400, { message: 'The request body must be valid JSON.' })
    }

    console.error('User data API failed', error)
    return response(500, { message: 'User data could not be processed.' })
  }
}
