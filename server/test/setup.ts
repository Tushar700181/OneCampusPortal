process.env.NODE_ENV = 'test';
process.env.JWT_SECRET ??= 'test-secret-at-least-16-chars';
process.env.MONGO_URI ??= process.env.TEST_MONGO_URI ?? 'mongodb://127.0.0.1:27017/onecampus_test';
